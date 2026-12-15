import { useEffect, useState, type FormEvent } from "react";
import { Archive, BookOpen, CalendarDays, Check, ChefHat, ChevronDown, ChevronLeft, ChevronRight, CupSoda, Edit3, Leaf, Moon, Plus, Search, Sparkles, Soup, Sun, Utensils, X } from "lucide-react";
import { trpc } from "./trpc";
import { foodTypeForCategory } from "../../shared/food-catalog";
import { useLocalization } from "./localization";

type MenuService = "ALMUERZO" | "CENA";
type GenerationPeriod = "DAILY" | "WEEKLY" | "MONTHLY";
type DietFilter = "ALL" | "YES" | "NO" | "UNKNOWN";
type DietaryValue = boolean | null;
type MenuFood = {
  foodId: string;
  foodName: string;
  component: string;
  sortOrder: number;
};
type MenuDraft = {
  date: string;
  service: MenuService;
  title: string;
  description: string;
  published: boolean;
  items: MenuFood[];
  ingredients: string;
  mainDish: string;
  sideDish: string;
  salad: string;
  dessert: string;
  drink: string;
  bread: string;
  nutritionalInformation: string;
  notes: string;
};
type FoodForm = {
  id?: string;
  name: string;
  categoryCode: string;
  subcategory: string;
  foodType: "ALIMENTO" | "PREPARACION" | "BEBIDA";
  description: string;
  sinTacc: DietaryValue;
  vegan: DietaryValue;
  vegetarian: DietaryValue;
  allergensVerified: boolean;
  allergenCodes: string[];
  calories: string;
  proteinGrams: string;
  carbohydrateGrams: string;
  fatGrams: string;
  fiberGrams: string;
  sodiumMilligrams: string;
};

const emptyFood = (): FoodForm => ({
  name: "", categoryCode: "", subcategory: "", foodType: "ALIMENTO", description: "",
  sinTacc: null, vegan: null, vegetarian: null, allergensVerified: false, allergenCodes: [],
  calories: "", proteinGrams: "", carbohydrateGrams: "", fatGrams: "", fiberGrams: "", sodiumMilligrams: ""
});

const dietLabel = (value: unknown, t: (source: string) => string) => value === true || value === 1
  ? t("Verificado: sí")
  : value === false || value === 0 ? t("Verificado: no") : t("Sin verificar");

const foodTypeLabel = (value: string, t: (source: string) => string) => value === "BEBIDA"
  ? t("Bebida")
  : value === "PREPARACION" ? t("Preparación") : t("Alimento");

function asDietaryValue(value: string): DietaryValue {
  return value === "yes" ? true : value === "no" ? false : null;
}

function MenuGeneratorIllustration() {
  return <svg className="menu-generator-art" viewBox="0 0 220 170" aria-hidden="true" focusable="false">
    <circle className="menu-generator-plate" cx="110" cy="86" r="63" />
    <circle className="menu-generator-plate-inner" cx="110" cy="86" r="49" />
    <path className="menu-generator-food-green" d="M75 91c9-22 28-29 46-17 10 7 11 19 2 28-14 15-38 17-49 5-4-4-3-10 1-16Z" />
    <path className="menu-generator-food-gold" d="M124 101c-4-13 6-29 20-30 10-1 16 6 13 15-4 14-18 25-30 22-2-1-3-3-3-7Z" />
    <path className="menu-generator-food-light" d="M72 48c7-8 17-11 24-6 4 3 4 8 0 12-6 7-17 9-24 4-3-2-3-6 0-10Z" />
    <path className="menu-generator-leaf" d="M157 39c7-18 22-25 37-21-2 16-14 27-32 28m-2-2c5-9 13-16 23-20" />
    <path className="menu-generator-cutlery" d="M29 40v26m-8-26v13m8-13v13m8-13v13m-8 1v57m160-71v30m-8-30c-4 13-4 23 0 29h16c4-6 4-16 0-29m-8 29v42" />
    <circle className="menu-generator-dot" cx="58" cy="116" r="3" /><circle className="menu-generator-dot" cx="167" cy="121" r="2" />
  </svg>;
}

export function MenuCatalogTools({ canManage, defaultDate }: { canManage: boolean; defaultDate: string }) {
  const { t } = useLocalization();
  const [date, setDate] = useState(defaultDate);
  const [service, setService] = useState<MenuService>("ALMUERZO");
  const [draft, setDraft] = useState<MenuDraft | null>(null);
  const [foodForm, setFoodForm] = useState<FoodForm | null>(null);
  const [search, setSearch] = useState("");
  const [categoryCode, setCategoryCode] = useState("");
  const [dietFilters, setDietFilters] = useState<{ sinTacc: DietFilter; vegan: DietFilter; vegetarian: DietFilter }>({ sinTacc: "ALL", vegan: "ALL", vegetarian: "ALL" });
  const [page, setPage] = useState(1);
  const [includeInactive, setIncludeInactive] = useState(false);
  const [itemSearch, setItemSearch] = useState("");
  const [component, setComponent] = useState(() => t("Plato principal"));
  const [selectionMessage, setSelectionMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [generationPeriod, setGenerationPeriod] = useState<GenerationPeriod>("WEEKLY");
  const [nutritionalPercentage, setNutritionalPercentage] = useState(80);
  const [generationMessage, setGenerationMessage] = useState("");
  const catalogSearch = draft ? itemSearch : search;
  useEffect(() => setDate(defaultDate), [defaultDate]);
  const utils = trpc.useUtils();
  const categories = trpc.foodCatalog.categories.useQuery(undefined, { enabled: canManage });
  const allergens = trpc.foodCatalog.allergens.useQuery(undefined, { enabled: canManage });
  const foods = trpc.foodCatalog.list.useQuery({
    search: catalogSearch,
    categoryCode: draft ? undefined : categoryCode || undefined,
    ...(draft ? { sinTacc: "ALL" as const, vegan: "ALL" as const, vegetarian: "ALL" as const, includeInactive: false } : { ...dietFilters, includeInactive }),
    page, pageSize: 20
  }, { enabled: canManage });
  const menu = trpc.menu.list.useQuery({ from: date, to: date }, { enabled: canManage });
  const generatorSettings = trpc.menuGenerator.settings.useQuery(undefined, { enabled: canManage });
  useEffect(() => {
    if (generatorSettings.data) setNutritionalPercentage(generatorSettings.data.nutritionalPercentage);
  }, [generatorSettings.data]);
  const saveGeneratorSettings = trpc.menuGenerator.setNutritionalPercentage.useMutation({
    onSuccess: (result) => {
      setNutritionalPercentage(result.nutritionalPercentage);
      setGenerationMessage(t("Porcentaje de menú actualizado."));
      setErrorMessage("");
    },
    onError: (error) => setErrorMessage(error.message)
  });
  const generateMenus = trpc.menuGenerator.generate.useMutation({
    onSuccess: async (result) => {
      setGenerationMessage(`${result.generated} ${t("menús creados como borrador;")} ${result.skipped} ${t("servicios existentes conservados.")}`);
      setErrorMessage("");
      await utils.menu.list.invalidate();
    },
    onError: (error) => setErrorMessage(error.message)
  });
  const saveMenu = trpc.menu.save.useMutation({
    onSuccess: async () => {
      if (draft) {
        setDate(draft.date);
        setService(draft.service);
      }
      setDraft(null);
      setErrorMessage("");
      await utils.menu.list.invalidate();
    },
    onError: (error) => setErrorMessage(error.message)
  });
  const createFood = trpc.foodCatalog.create.useMutation({
    onSuccess: async (_result, input) => {
      setFoodForm(null);
      setErrorMessage("");
      setSearch("");
      setCategoryCode(input.categoryCode);
      setPage(1);
      await utils.foodCatalog.list.invalidate();
    },
    onError: (error) => setErrorMessage(error.message)
  });
  const updateFood = trpc.foodCatalog.update.useMutation({
    onSuccess: async (_result, input) => {
      setFoodForm(null);
      setErrorMessage("");
      setSearch("");
      setCategoryCode(input.categoryCode);
      setPage(1);
      await utils.foodCatalog.list.invalidate();
    },
    onError: (error) => setErrorMessage(error.message)
  });
  const setFoodActive = trpc.foodCatalog.setActive.useMutation({
    onSuccess: async () => { setErrorMessage(""); await utils.foodCatalog.list.invalidate(); },
    onError: (error) => setErrorMessage(error.message)
  });

  if (!canManage) return null;

  const openDraft = (entry?: NonNullable<typeof menu.data>[number]) => {
    setErrorMessage("");
    setSelectionMessage("");
    setPage(1);
    setItemSearch("");
    setDraft(entry ? {
      date: String(entry.serviceDate).slice(0, 10),
      service: entry.service as MenuService,
      title: String(entry.title),
      description: String(entry.description ?? ""),
      published: Boolean(entry.published),
      items: entry.items.map((item) => ({
        foodId: String(item.foodId), foodName: String(item.foodName),
        component: String(item.component), sortOrder: Number(item.sortOrder)
      })),
      ingredients: String(entry.ingredients ?? ""),
      mainDish: String(entry.mainDish ?? ""),
      sideDish: String(entry.sideDish ?? ""),
      salad: String(entry.salad ?? ""),
      dessert: String(entry.dessert ?? ""),
      drink: String(entry.drink ?? ""),
      bread: String(entry.bread ?? ""),
      nutritionalInformation: String(entry.nutritionalInformation ?? ""),
      notes: String(entry.notes ?? "")
    } : {
      date, service, title: "", description: "", published: false, items: [],
      ingredients: "", mainDish: "", sideDish: "", salad: "", dessert: "", drink: "", bread: "",
      nutritionalInformation: "", notes: ""
    });
  };

  const openFood = (item?: NonNullable<typeof foods.data>["items"][number]) => {
    setErrorMessage("");
    setFoodForm(item ? {
      id: String(item.id),
      name: String(item.name),
      categoryCode: String(item.categoryCode),
      subcategory: String(item.subcategory ?? ""),
      foodType: item.foodType as FoodForm["foodType"],
      description: String(item.description ?? ""),
      sinTacc: item.sinTacc as DietaryValue,
      vegan: item.vegan as DietaryValue,
      vegetarian: item.vegetarian as DietaryValue,
      allergensVerified: Boolean(item.allergensVerified),
      allergenCodes: item.allergenCodes,
      calories: item.calories == null ? "" : String(item.calories),
      proteinGrams: item.proteinGrams == null ? "" : String(item.proteinGrams),
      carbohydrateGrams: item.carbohydrateGrams == null ? "" : String(item.carbohydrateGrams),
      fatGrams: item.fatGrams == null ? "" : String(item.fatGrams),
      fiberGrams: item.fiberGrams == null ? "" : String(item.fiberGrams),
      sodiumMilligrams: item.sodiumMilligrams == null ? "" : String(item.sodiumMilligrams)
    } : emptyFood());
  };

  const submitFood = (event: FormEvent) => {
    event.preventDefault();
    if (!foodForm) return;
    const payload = {
      name: foodForm.name,
      categoryCode: foodForm.categoryCode,
      subcategory: foodForm.subcategory || null,
      foodType: foodForm.foodType,
      description: foodForm.description || null,
      sinTacc: foodForm.sinTacc,
      vegan: foodForm.vegan,
      vegetarian: foodForm.vegetarian,
      allergensVerified: foodForm.allergensVerified,
      allergenCodes: foodForm.allergenCodes,
      calories: foodForm.calories === "" ? null : Number(foodForm.calories),
      proteinGrams: foodForm.proteinGrams === "" ? null : Number(foodForm.proteinGrams),
      carbohydrateGrams: foodForm.carbohydrateGrams === "" ? null : Number(foodForm.carbohydrateGrams),
      fatGrams: foodForm.fatGrams === "" ? null : Number(foodForm.fatGrams),
      fiberGrams: foodForm.fiberGrams === "" ? null : Number(foodForm.fiberGrams),
      sodiumMilligrams: foodForm.sodiumMilligrams === "" ? null : Number(foodForm.sodiumMilligrams)
    };
    if (foodForm.id) updateFood.mutate({ ...payload, id: foodForm.id });
    else createFood.mutate(payload);
  };

  const addFoodToDraft = (foodId: string) => {
    const food = foods.data?.items.find((item) => String(item.id) === foodId);
    const foodName = String(food?.name ?? t("Alimento"));
    const selectedComponent = component.trim() || t("Acompañamiento");
    setDraft((current) => {
      if (!current || current.items.some((item) => item.foodId === foodId)) return current;
      return {
        ...current,
        items: [...current.items, {
          foodId, foodName,
          component: selectedComponent, sortOrder: current.items.length
        }]
      };
    });
    setSelectionMessage(`${foodName} ${t("agregado al menú.")}`);
  };

  return <section className="surface-card catalog-tools">
    <div className="surface-heading menu-studio-heading">
      <div className="menu-studio-brand">
        <span className="menu-studio-mark"><ChefHat size={25} /><i><Utensils size={13} /></i></span>
        <div><span className="eyebrow">{t("PLANIFICACIÓN Y CATÁLOGO")}</span><h3>{t("Constructor de menú y alimentos")}</h3><p className="catalog-intro">{t("Armá cada servicio con componentes del catálogo. Los datos dietarios y los alérgenos sin verificar se muestran como desconocidos; no se presumen aptitudes.")}</p></div>
      </div>
      <button className="button button-primary" aria-expanded={Boolean(draft)} disabled={Boolean(draft)} onClick={() => openDraft()}><Plus size={16} /> {t("Nuevo menú estructurado")}</button>
    </div>
    {(categories.error || allergens.error) && <p className="form-error">{categories.error?.message ?? allergens.error?.message}</p>}
    {draft && <section id="menu-structured-editor" className="catalog-inline-editor" aria-labelledby="menu-builder-title">
      <div className="menu-inline-editor-head">
        <div className="menu-inline-editor-title">
          <span><ChefHat size={19} /></span>
          <div><span className="eyebrow">{t("EDICIÓN DE MENÚ")}</span><h4 id="menu-builder-title">{t("Constructor de menú")}</h4></div>
        </div>
        <button type="button" className="icon-button" aria-label={t("Cerrar constructor")} onClick={() => setDraft(null)}><X size={18} /></button>
      </div>
      <form className="menu-inline-editor-form" onSubmit={(event) => { event.preventDefault(); saveMenu.mutate(draft); }}>
        <div className="menu-editor-fields">
          <div className="form-grid"><label className="field">{t("Fecha")}<input type="date" required value={draft.date} onChange={(event) => setDraft({ ...draft, date: event.target.value })} /></label><label className="field">{t("Servicio")}<select value={draft.service} onChange={(event) => setDraft({ ...draft, service: event.target.value as MenuService })}><option value="ALMUERZO">{t("Almuerzo")}</option><option value="CENA">{t("Cena")}</option></select></label></div>
          <label className="field">{t("Nombre del menú")}<input required minLength={3} maxLength={180} value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} /></label>
          <label className="field">{t("Descripción")}<textarea rows={2} maxLength={2000} value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} /></label>
          <label className="field">{t("Componente del menú")}<input maxLength={80} value={component} onChange={(event) => setComponent(event.target.value)} placeholder={t("Plato principal, guarnición…")} /></label>
        </div>
        <div className="menu-editor-library">
          <div className="menu-editor-library-heading"><span className="menu-editor-library-icon"><BookOpen size={17} /></span><div><span className="eyebrow">{t("BIBLIOTECA")}</span><h5>{t("Elegí alimentos para este menú")}</h5></div></div>
          <p className="catalog-hint"><Utensils size={15} /> {t("Elegí alimentos desde el catálogo. El componente permite agrupar plato, guarnición, ensalada u otras partes.")}</p>
          <label className="catalog-search"><Search size={16} /><input value={itemSearch} maxLength={100} placeholder={t("Buscar en el catálogo")} onChange={(event) => { setItemSearch(event.target.value); setPage(1); setSelectionMessage(""); }} /></label>
          {selectionMessage && <p className="catalog-selection-status" role="status">{selectionMessage}</p>}
          {foods.isLoading ? <p className="catalog-status">{t("Cargando alimentos y preparaciones…")}</p> : foods.error ? <p className="form-error">{foods.error.message}</p> : !foods.data?.items.length ? <p className="catalog-status">{t("No hay alimentos ni preparaciones para esta búsqueda. Probá con otro nombre.")}</p> : <div className="menu-builder-picks">{foods.data.items.map((item) => {
            const selected = draft.items.some((entry) => entry.foodId === String(item.id));
            return <button type="button" className={`menu-builder-pick${selected ? " menu-builder-pick-selected" : ""}`} key={String(item.id)} disabled={selected} aria-pressed={selected} onClick={() => addFoodToDraft(String(item.id))}><span>{String(item.name)}<small>{foodTypeLabel(String(item.foodType), t)} · {String(item.categoryLabel)}</small></span>{selected ? <Check size={14} /> : <Plus size={14} />}</button>;
          })}</div>}
          <section className="menu-builder-selected" aria-label={t("Alimentos seleccionados para el menú")}>
            <strong>{t("Seleccionados para este menú")} ({draft.items.length})</strong>
            {draft.items.length ? <div className="menu-builder-items">{draft.items.map((selected, index) => {
              const foodName = selected.foodName;
              return <div className="menu-builder-item" key={`${selected.foodId}-${index}`}><span><small>{selected.component}</small><strong>{foodName}</strong></span><button type="button" className="icon-button" aria-label={`${t("Quitar")} ${foodName}`} onClick={() => { setDraft((current) => current ? { ...current, items: current.items.filter((_, itemIndex) => itemIndex !== index) } : current); setSelectionMessage(`${foodName} ${t("quitado del menú.")}`); }}><X size={15} /></button></div>;
            })}</div> : <p className="catalog-status">{t("Todavía no seleccionaste alimentos. Tocá una opción del catálogo para agregarla.")}</p>}
          </section>
          <div className="catalog-pagination"><span>{foods.data?.total ?? 0} {t("alimentos encontrados")}</span><div><button type="button" className="icon-button" aria-label={t("Página anterior del catálogo")} disabled={page <= 1} onClick={() => setPage((value) => value - 1)}><ChevronLeft size={17} /></button><button type="button" className="icon-button" aria-label={t("Página siguiente del catálogo")} disabled={page * 20 >= (foods.data?.total ?? 0)} onClick={() => setPage((value) => value + 1)}><ChevronRight size={17} /></button></div></div>
        </div>
        <div className="menu-editor-footer">
          <label className="checkbox-field"><input type="checkbox" checked={draft.published} onChange={(event) => setDraft({ ...draft, published: event.target.checked })} /> {t("Publicar para usuarios")}</label>
          {errorMessage && <p className="form-error">{errorMessage}</p>}
          <button className="button button-primary" disabled={saveMenu.isPending}>{saveMenu.isPending ? t("Guardando…") : t("Guardar menú")} <Utensils size={16} /></button>
        </div>
      </form>
    </section>}
    <div className="menu-generator-controls">
      <div className="menu-generator-copy">
        <div className="menu-generator-icon"><Sparkles size={20} /></div>
        <div><span className="eyebrow">{t("PLANIFICACIÓN AUTOMÁTICA")}</span><h4>{t("Generar almuerzos y cenas")}</h4><p>{t("Se crean como borradores, se omiten los servicios que ya tienen menú y deben revisarse antes de publicar.")}</p><span className="menu-generator-draft"><BookOpen size={13} /> {t("Borradores para revisar")}</span></div>
        <MenuGeneratorIllustration />
      </div>
      <div className="menu-generator-setup">
        <div className="menu-generator-fields">
          <label className="field">{t("Desde")}<input type="date" value={date} onChange={(event) => setDate(event.target.value)} /></label>
          <label className="field">{t("Período")}<select value={generationPeriod} onChange={(event) => setGenerationPeriod(event.target.value as GenerationPeriod)}><option value="DAILY">{t("Diario")}</option><option value="WEEKLY">{t("Semanal")}</option><option value="MONTHLY">{t("Mensual (30 días)")}</option></select></label>
          <label className="field">{t("Comidas nutricionales (%)")}<input type="number" min="0" max="100" step="1" value={nutritionalPercentage} onChange={(event) => setNutritionalPercentage(Number(event.target.value))} /></label>
        </div>
        <div className="menu-generator-actions">
          <button className="button button-secondary" type="button" disabled={saveGeneratorSettings.isPending || !Number.isInteger(nutritionalPercentage) || nutritionalPercentage < 0 || nutritionalPercentage > 100} onClick={() => saveGeneratorSettings.mutate({ percentage: nutritionalPercentage })}><Check size={15} /> {saveGeneratorSettings.isPending ? t("Guardando…") : t("Guardar porcentaje")}</button>
          <button className="button button-primary" type="button" disabled={generateMenus.isPending || generatorSettings.isLoading || !date} onClick={() => { setGenerationMessage(""); setErrorMessage(""); generateMenus.mutate({ startDate: date, period: generationPeriod }); }}><Sparkles size={15} /> {generateMenus.isPending ? t("Generando…") : t("Generar borradores")}</button>
        </div>
      </div>
      {generationMessage && <p className="catalog-status" role="status">{generationMessage}</p>}
      {generatorSettings.error && <p className="form-error">{generatorSettings.error.message}</p>}
    </div>
    <div className="catalog-date-panel">
      <div className="catalog-date-heading"><span><CalendarDays size={18} /></span><div><span className="eyebrow">{t("AGENDA")}</span><strong>{t("Menús por fecha y servicio")}</strong></div></div>
      <div className="catalog-date-row">
        <label className="field">{t("Fecha de consulta")}<input type="date" value={date} onChange={(event) => { setDate(event.target.value); setPage(1); }} /></label>
        <label className="field">{t("Servicio")}<select value={service} onChange={(event) => setService(event.target.value as MenuService)}><option value="ALMUERZO">{t("Almuerzo")}</option><option value="CENA">{t("Cena")}</option></select></label>
        <button className="button button-secondary" disabled={Boolean(draft)} onClick={() => openDraft()}><Plus size={15} /> {t("Crear menú de este servicio")}</button>
      </div>
    </div>
    {menu.isLoading ? <p className="catalog-status">{t("Consultando los menús de la fecha…")}</p> : menu.error ? <p className="form-error">{menu.error.message}</p> : <div className="catalog-existing-menus">
      <div className="catalog-existing-heading"><span><BookOpen size={17} /></span><strong>{t("Menús registrados para la fecha")}</strong></div>
      {!menu.data?.length ? <div className="catalog-menu-empty"><Soup size={19} /><span>{t("No hay menús. Podés crear uno estructurado.")}</span></div> : <div className="catalog-menu-grid">{menu.data.map((entry) => {
        const ServiceIcon = entry.service === "ALMUERZO" ? Sun : Moon;
        return <article className={`catalog-menu-row ${entry.service === "CENA" ? "catalog-menu-row-dinner" : ""}`} key={String(entry.id)}>
          <span className="catalog-menu-icon"><ServiceIcon size={20} /></span>
          <div className="catalog-menu-copy"><div><b>{entry.service === "ALMUERZO" ? t("Almuerzo") : t("Cena")}</b><span className={`catalog-menu-status ${entry.published ? "is-published" : ""}`}>{entry.published ? t("Publicado") : t("Borrador")}</span></div><strong>{String(entry.title)}</strong><small>{entry.items.length} {t("componentes")}</small></div>
          <button className="table-action" disabled={Boolean(draft)} onClick={() => openDraft(entry)}><Edit3 size={14} /> {t("Editar estructura")}</button>
        </article>;
      })}</div>}
    </div>}

    <div className="catalog-section-head"><div className="catalog-library-title"><span className="catalog-library-icon"><BookOpen size={19} /></span><div><span className="eyebrow">{t("BIBLIOTECA")}</span><h4>{t("Alimentos")} <span className="catalog-count">{foods.data?.total ?? 0}</span></h4></div></div><button className="button button-secondary" onClick={() => openFood()}><Plus size={15} /> {t("Agregar alimento")}</button></div>
    <div className="catalog-filters">
      <label className="catalog-search"><Search size={16} /><input value={search} maxLength={100} placeholder={t("Buscar alimento o preparación")} onChange={(event) => { setSearch(event.target.value); setPage(1); }} /></label>
      <label className="field">{t("Categoría")}<select value={categoryCode} onChange={(event) => { setCategoryCode(event.target.value); setPage(1); }}><option value="">{t("Todas")}</option>{categories.data?.map((item) => <option key={String(item.code)} value={String(item.code)}>{String(item.label)}</option>)}</select></label>
      {(["sinTacc", "vegan", "vegetarian"] as const).map((key) => <label className="field" key={key}>{t(key === "sinTacc" ? "Sin TACC" : key === "vegan" ? "Vegano" : "Vegetariano")}<select value={dietFilters[key]} onChange={(event) => { setDietFilters({ ...dietFilters, [key]: event.target.value as typeof dietFilters[typeof key] }); setPage(1); }}><option value="ALL">{t("Todos")}</option><option value="YES">{t("Verificado: sí")}</option><option value="NO">{t("Verificado: no")}</option><option value="UNKNOWN">{t("Sin verificar")}</option></select></label>)}
      <label className="checkbox-field"><input type="checkbox" checked={includeInactive} onChange={(event) => { setIncludeInactive(event.target.checked); setPage(1); }} /> {t("Incluir inactivos")}</label>
    </div>
    {foods.isLoading ? <p className="catalog-status">{t("Cargando catálogo…")}</p> : foods.error ? <p className="form-error">{foods.error.message}</p> : !foods.data?.items.length ? <p className="catalog-status">{t("No hay alimentos para estos filtros.")}</p> : <div className="catalog-food-list">{foods.data.items.map((item) => {
      const FoodIcon = item.foodType === "BEBIDA" ? CupSoda : item.foodType === "PREPARACION" ? Soup : Leaf;
      return <article className={`catalog-food-row ${item.active ? "" : "catalog-food-inactive"}`} key={String(item.id)}>
      <span className={`catalog-food-icon ${item.foodType === "BEBIDA" ? "is-drink" : item.foodType === "PREPARACION" ? "is-preparation" : ""}`}><FoodIcon size={19} /></span>
      <div className="catalog-food-main"><strong>{String(item.name)}</strong><span>{foodTypeLabel(String(item.foodType), t)} · {String(item.categoryLabel)}{item.subcategory ? ` · ${String(item.subcategory)}` : ""}{!item.active && ` · ${t("Inactivo")}`}</span>
        <small>{dietLabel(item.sinTacc, t)} {t("sin TACC")} · {dietLabel(item.vegan, t)} {t("vegano")} · {dietLabel(item.vegetarian, t)} {t("vegetariano")} · {item.allergensVerified ? `${t("Alérgenos revisados:")} ${item.allergenCodes.length ? item.allergenCodes.map((code) => allergens.data?.find((allergen) => allergen.code === code)?.label ?? code).join(", ") : t("ninguno declarado")}` : t("Alérgenos sin verificar")}</small>
      </div>
      <div className="catalog-row-actions"><button className="table-action" onClick={() => openFood(item)}><Edit3 size={14} /> {t("Editar")}</button>{draft && item.active && <button className="table-action" disabled={draft.items.some((selected) => selected.foodId === String(item.id))} onClick={() => addFoodToDraft(String(item.id))}><Plus size={14} /> {t("Agregar")}</button>}<button className="table-action danger-action" onClick={() => setFoodActive.mutate({ id: String(item.id), active: !item.active })}><Archive size={14} /> {item.active ? t("Desactivar") : t("Reactivar")}</button></div>
    </article>;
    })}</div>}
    <div className="catalog-pagination"><span>{t("Página")} {page} · {foods.data?.total ?? 0} {t("alimentos")}</span><div><button className="icon-button" aria-label={t("Página anterior")} disabled={page <= 1} onClick={() => setPage((value) => value - 1)}><ChevronLeft size={17} /></button><button className="icon-button" aria-label={t("Página siguiente")} disabled={page * 20 >= (foods.data?.total ?? 0)} onClick={() => setPage((value) => value + 1)}><ChevronRight size={17} /></button></div></div>
    {errorMessage && <p className="form-error catalog-error">{errorMessage}</p>}

    {foodForm && <div className="modal-backdrop" role="presentation"><section className="modal-card catalog-modal" role="dialog" aria-modal="true" aria-labelledby="food-form-title"><div className="modal-head"><h2 id="food-form-title">{foodForm.id ? t("Editar alimento") : t("Nuevo alimento")}</h2><button className="icon-button" aria-label={t("Cerrar formulario")} onClick={() => setFoodForm(null)}><X size={18} /></button></div>
      <form className="modal-form" onSubmit={submitFood}>
        <label className="field">{t("Nombre")}<input required minLength={2} maxLength={160} value={foodForm.name} onChange={(event) => setFoodForm({ ...foodForm, name: event.target.value })} /></label>
        <div className="form-grid">
          <label className="field">{t("Categoría")}
            <select required value={foodForm.categoryCode} disabled={categories.isLoading || Boolean(categories.error)} onChange={(event) => {
              const nextCategory = event.target.value;
              setFoodForm((current) => current && ({
                ...current,
                categoryCode: nextCategory,
                foodType: foodTypeForCategory(nextCategory)
              }));
            }}>
              <option value="">{categories.isLoading ? t("Cargando categorías…") : categories.error ? t("No se pudieron cargar") : t("Seleccionar categoría")}</option>
              {categories.data?.map((item) => <option key={String(item.code)} value={String(item.code)}>{String(item.label)}</option>)}
            </select>
          </label>
          <label className="field">{t("Tipo")}
            <select value={foodForm.foodType} onChange={(event) => {
              const nextType = event.target.value as FoodForm["foodType"];
              const beverageCategoryAvailable = categories.data?.some((item) => String(item.code) === "BEBIDAS") ?? false;
              setFoodForm((current) => current && ({
                ...current,
                foodType: nextType,
                categoryCode: nextType === "BEBIDA" && beverageCategoryAvailable
                  ? "BEBIDAS"
                  : nextType !== "BEBIDA" && current.categoryCode === "BEBIDAS" ? "" : current.categoryCode
              }));
            }}>
              <option value="ALIMENTO">{t("Alimento")}</option>
              <option value="PREPARACION">{t("Preparación")}</option>
              <option value="BEBIDA">{t("Bebida")}</option>
            </select>
          </label>
        </div>
        <label className="field">{t("Subcategoría")}<input maxLength={80} value={foodForm.subcategory} onChange={(event) => setFoodForm({ ...foodForm, subcategory: event.target.value })} /></label>
        <label className="field">{t("Descripción")}<textarea rows={2} maxLength={2000} value={foodForm.description} onChange={(event) => setFoodForm({ ...foodForm, description: event.target.value })} /></label>
        <div className="form-grid">{(["sinTacc", "vegan", "vegetarian"] as const).map((key) => <label className="field" key={key}>{t(key === "sinTacc" ? "Sin TACC" : key === "vegan" ? "Vegano" : "Vegetariano")}<select value={foodForm[key] === null ? "unknown" : foodForm[key] ? "yes" : "no"} onChange={(event) => setFoodForm({ ...foodForm, [key]: asDietaryValue(event.target.value) })}><option value="unknown">{t("Sin verificar")}</option><option value="yes">{t("Verificado: sí")}</option><option value="no">{t("Verificado: no")}</option></select></label>)}</div>
        <fieldset className="allergen-fieldset"><legend>{t("Alérgenos declarados")}</legend>{allergens.data?.map((allergen) => <label className="checkbox-field" key={String(allergen.code)}><input type="checkbox" checked={foodForm.allergenCodes.includes(String(allergen.code))} onChange={(event) => setFoodForm({ ...foodForm, allergenCodes: event.target.checked ? [...foodForm.allergenCodes, String(allergen.code)] : foodForm.allergenCodes.filter((code) => code !== String(allergen.code)) })} /> {String(allergen.label)}</label>)}<label className="checkbox-field allergen-verified"><input type="checkbox" checked={foodForm.allergensVerified} onChange={(event) => setFoodForm({ ...foodForm, allergensVerified: event.target.checked })} /> {t("Revisé y confirmé la información de alérgenos")}</label></fieldset>
        <p className="catalog-hint">{t("Dejá los valores nutricionales vacíos hasta contar con una fuente institucional o del proveedor. El sistema no los estima.")}</p>
        <div className="form-grid">{([["calories", "Calorías"], ["proteinGrams", "Proteínas (g)"], ["carbohydrateGrams", "Carbohidratos (g)"], ["fatGrams", "Grasas (g)"], ["fiberGrams", "Fibra (g)"], ["sodiumMilligrams", "Sodio (mg)"]] as const).map(([key, label]) => <label className="field" key={key}>{t(label)}<input type="number" min="0" step="0.01" value={foodForm[key]} onChange={(event) => setFoodForm({ ...foodForm, [key]: event.target.value })} /></label>)}</div>
        {errorMessage && <p className="form-error">{errorMessage}</p>}
        <button className="button button-primary button-full" disabled={createFood.isPending || updateFood.isPending}>{createFood.isPending || updateFood.isPending ? t("Guardando…") : t("Guardar alimento")} <Plus size={16} /></button>
      </form>
    </section></div>}
  </section>;
}

export function MenuStructuredDetails({ items }: { items: Array<Record<string, unknown>> }) {
  const { t } = useLocalization();
  if (!items.length) return null;
  const components = new Map<string, Array<Record<string, unknown>>>();
  for (const item of items) {
    const componentName = String(item.component);
    components.set(componentName, [...(components.get(componentName) ?? []), item]);
  }
  return <details className="menu-structured-details">
    <summary><span><Utensils size={15} /> {t("Ver ingredientes y componentes")} <small>{items.length}</small></span><ChevronDown size={16} /></summary>
    <div className="menu-structured-content">
      {[...components.entries()].map(([name, foods]) => <section className="structured-component" key={name}>
        <strong>{name}</strong>
        <ul>{foods.map((food) => {
          const allergens = Array.isArray(food.allergens) ? food.allergens.map(String) : [];
          return <li key={String(food.id)}>
            <span>{String(food.foodName)}</span>
            <small>{t("Sin TACC:")} {dietLabel(food.sinTacc, t)} · {t("Vegano:")} {dietLabel(food.vegan, t)} · {t("Vegetariano:")} {dietLabel(food.vegetarian, t)}</small>
            <small>{food.allergensVerified ? `${t("Alérgenos verificados:")} ${allergens.length ? allergens.join(", ") : t("ninguno declarado")}` : t("Alérgenos sin verificar")}</small>
          </li>;
        })}</ul>
      </section>)}
      <p className="catalog-hint">{t("“Sin verificar” indica que no se cargaron datos confirmados; no representa una garantía de aptitud ni de ausencia de alérgenos.")}</p>
    </div>
  </details>;
}
