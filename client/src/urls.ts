export function comedorUrl(path: string): string {
  return `${import.meta.env.BASE_URL}${path.replace(/^\/+/, '')}`
}

export const bienestarPortalUrl = "https://www.unca.edu.ar/bienestar";
