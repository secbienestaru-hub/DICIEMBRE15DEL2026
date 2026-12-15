# CocineroIA y agentes digitales

## Capacidades implementadas

CocineroIA dispone de un conector opcional para un endpoint institucional compatible con OpenAI. Está desactivado por defecto y solo se usa cuando se configura y la persona marca explícitamente que quiere enviar esa consulta al endpoint. Si está desactivado, las consultas continúan con el clasificador local; si el proveedor falla, la solicitud falla explícitamente y no se ejecuta una alternativa silenciosa.

El proveedor solo puede elegir entre las herramientas de lectura registradas abajo. No recibe resultados de la base de datos, no genera SQL ni decide permisos. El servidor ejecuta la herramienta seleccionada con la identidad y permisos de la sesión, y registra la selección sin guardar el texto original.

Para habilitarlo, configurar en el entorno del servidor:

- `COCINEROIA_LLM_ENABLED=true`
- `COCINEROIA_LLM_BASE_URL=https://<endpoint-institucional>/v1`
- `COCINEROIA_LLM_MODEL=<modelo-aprobado>`
- `COCINEROIA_LLM_API_KEY` desde el gestor de secretos institucional

La URL debe usar HTTPS; HTTP solo se acepta en loopback durante desarrollo. No colocar la clave en el repositorio, archivos ZIP, capturas ni conversaciones. La pantalla no expone URL, modelo ni secreto. Si falta cualquier valor, no se conecta.

Las consultas reconocidas invocan herramientas de lectura del servidor con identificadores y fuentes explícitos:

- `menu.published.list`: menús publicados desde `menu_entries`.
- `reservations.own.list`: próximas reservas de la propia cuenta.
- `reservations.pending.count`: conteo de reservas futuras, con `reservations:read:all`.
- `payments.pending.summary`: agregados de referencias de pago; el Supervisor también puede consultar el conteo de ajustes abiertos.
- `incidents.open.summary`: conteo de incidentes abiertos o en investigación.
- `system.database.health`: comprobación puntual de la conexión a la base de datos.
- `modules.overview`: resumen agregado de los módulos visibles para el rol autenticado. Cada módulo vuelve a comprobar permisos en el servidor; módulos no implementados se identifican como tales, sin datos ni operaciones simulados.

El backend aplica permisos a cada herramienta. No hay acceso libre a SQL ni ejecución de escrituras sin una confirmación humana explícita. Los resúmenes no envían resultados de la base de datos al modelo. Las ejecuciones y los rechazos por permisos se registran en la auditoría sin guardar el texto original de la consulta. La respuesta muestra el identificador de herramienta, fuente, modo y hora de ejecución.

## Informes descargables

El Supervisor y el Administrador Local pueden generar un informe operativo CSV a partir de conteos agregados de reservas, producción de cocina, incidentes y menús publicados. Solo el Supervisor puede generar el resumen financiero CSV, condicionado a permisos de lectura y exportación. Los datos financieros se limitan a agregados de referencias y, para el Supervisor, ajustes; no incluyen datos personales ni referencias bancarias. CocineroIA no genera todavía archivos de créditos, expedientes, auditoría ni PDF.

Los informes se generan en el servidor desde consultas a MariaDB, indican período y fuentes, usan UTF-8 con BOM, separador compatible con planillas y protección contra fórmulas CSV. CocineroIA devuelve el archivo descargable y su SHA-256; registra tipo, fuentes, cantidad de filas, nombre y huella en la auditoría. Los montos agregados de referencias se describen como importes registrados y no como saldos contables ni fondos acreditados. La generación se bloquea para cuentas de demostración.

Actualmente estos informes se entregan como CSV y no se archivan en un centro documental persistente. No se afirma que exista generación CocineroIA de PDF, DOCX, XLSX, ODT u ODS.

## Autorización humana y operaciones sensibles

CocineroIA no puede aprobar créditos, autorizar o ejecutar pagos, devoluciones, débitos, cambios de tarifas o permisos, publicar contenido, eliminar registros ni modificar datos financieros. Las solicitudes sensibles se rechazan y auditan sin conservar su texto. No existe autonomía en segundo plano: las propuestas viven únicamente en la conversación abierta y no se ejecutan sin pulsar «Confirmar acción».

Con el proveedor institucional habilitado, se pueden proponer estas ocho operaciones acotadas: crear o cancelar una reserva propia, unirse o salir de la lista de espera propia, crear un incidente para revisión, registrar producción de cocina, marcar como leída una notificación propia y enviar una solicitud de beca para revisión humana. La interfaz muestra la propuesta y permite confirmarla o descartarla. Al confirmar, el servidor valida otra vez los datos, rol y permisos y llama al procedimiento existente del módulo; la acción y su resultado quedan auditados. No son delegaciones revocables ni tareas programadas.

El informe financiero es una consulta de solo lectura solicitada por el Supervisor; no autoriza ni ejecuta operaciones. La aprobación institucional sigue correspondiendo a personas autorizadas.

## Controles de agentes

La página de agentes permite al Supervisor cambiar el modo y detener un agente por emergencia. Cada cambio requiere un motivo y se registra en la auditoría. La Administración Local puede consultar estados y actividad, pero no cambiar controles.

- El Supervisor puede delegar solo alcances de lectura a un agente activo o en modo de solo lectura.
- Cada delegación guarda alcance, motivo, responsable y vencimiento (máximo 30 días); puede revocarse y ambas acciones quedan auditadas.
- Las comprobaciones periódicas solo se ejecutan mientras existe una delegación vigente para el alcance correspondiente. Vencimiento, revocación, suspensión o detención impiden nuevas comprobaciones.
- El agente Administrador no puede recibir el alcance financiero de ajustes y devoluciones.
- `ACTIVO`: permite las comprobaciones periódicas de solo lectura existentes.
- `SOLO_LECTURA`: conserva únicamente comprobaciones de lectura; no habilita acciones mutables.
- `SUSPENDIDO`: pausa las comprobaciones periódicas.
- `DETENIDO`: detención de emergencia; la recuperación requiere un procedimiento separado y no se ofrece como reactivación directa en la interfaz.

## Límites y dependencias pendientes

- El conector institucional ya está implementado, pero permanece inactivo hasta que la institución configure y apruebe endpoint, modelo y secreto en el entorno. La selección por modelo solo elige entre herramientas registradas: no es una política general de planificación ni tiene acceso libre a los módulos.
- El historial conversacional permanece solo en la pantalla; no existe memoria institucional persistente ni capacitación o evaluación automática.
- El resumen abarca los módulos existentes para los que la persona tiene permiso. Inventario y tareas internas no están implementados. Los informes siguen limitados a CSV operativo y financiero; no sustituyen los módulos de inventario, créditos, conciliación, expedientes ni auditoría.
- No existe almacenamiento/versionado de informes en un centro documental. La descarga CSV y su huella quedan auditadas, pero el archivo descargado debe archivarse por un procedimiento institucional.
- La confirmación cubre solo las ocho operaciones enumeradas; acciones sensibles y otras escrituras se completan en sus módulos existentes. Las propuestas no se guardan si se cierra la conversación y no hay reintentos automáticos.

Las capacidades descritas como pendientes requieren diseño, permisos y, cuando corresponda, configuración o aprobación institucional. No se simulan integraciones ni se atribuye aprendizaje al modelo.
