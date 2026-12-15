import { comedorUrl } from "./urls";

export const brandAssets = {
  comedorLogo: comedorUrl("branding/comedor-logo.webp"),
  uncaWordmark: comedorUrl("branding/unca-wordmark.webp"),
  bienestarLogo: comedorUrl("branding/bienestar.svg"),
  loginExterior: comedorUrl("branding/login-exterior.jpg"),
  loginCover: comedorUrl("branding/login-cover.png"),
} as const;

export const comedorPhotos = [
  {
    src: comedorUrl("branding/dining-service.webp"),
    alt: "Estudiantes y personal compartiendo el almuerzo en el Comedor Universitario.",
    caption: "Un espacio para compartir cada comida.",
    width: 596,
    height: 335
  },
  {
    src: comedorUrl("branding/dining-room.webp"),
    alt: "Salón interior del Comedor Universitario, con mesas y sillas para los comensales.",
    caption: "El salón del Comedor Universitario.",
    width: 516,
    height: 387
  },
  {
    src: comedorUrl("branding/community-visit.webp"),
    alt: "Grupo visitante frente al edificio del Comedor Universitario.",
    caption: "El Comedor como espacio de encuentro.",
    width: 1024,
    height: 768
  },
  {
    src: comedorUrl("branding/exterior-secondary.webp"),
    alt: "Vista exterior del edificio del Comedor Universitario de la UNCA.",
    caption: "El edificio del Comedor Universitario.",
    width: 548,
    height: 364
  },
  {
    src: comedorUrl("branding/service-queue.webp"),
    alt: "Comensales esperando su turno en el sector de atención del Comedor Universitario.",
    caption: "Atención a la comunidad universitaria.",
    width: 1280,
    height: 675
  }
] as const;
