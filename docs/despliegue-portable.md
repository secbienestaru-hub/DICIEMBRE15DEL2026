# Paquete portable y despliegue

El generador produce dos paquetes en la carpeta superior al proyecto:

- `SistemaComedor2027.zip`: fuentes, documentación, build de producción y una copia verificada de MariaDB con sus adjuntos BLOB. La base y el `.env` se incluyen cifrados con AES-256-GCM.
- `SistemaComedorGitHub2027.zip`: fuentes y archivos del proyecto para publicar en GitHub; excluye el build generado.

Se excluyen `node_modules` y `storage/clamav-db`: npm recrea las dependencias desde `package-lock.json` y ClamAV descarga firmas actualizadas con `freshclam`. Así el ZIP no carga dependencias de desarrollo ni firmas grandes que envejecen. Antes de aceptar adjuntos, instala ClamAV, descarga sus firmas y configura `CLAMSCAN_PATH` y `CLAMAV_DATABASE_PATH`.

El ZIP para GitHub excluye datos, dependencias instaladas, firmas de ClamAV, `.env`, respaldos y secretos. El ZIP maestro no incluye `.env` ni volcados SQL en texto claro; contiene copias cifradas y conserva fuera del archivo la clave `BACKUP_ENCRYPTION_KEY`. Guardá esa clave en un gestor seguro independiente: sin ella no se puede recuperar la base ni la configuración cifrada. No publiques `SistemaComedor2027.zip`.

El ZIP conserva `dist/` para servir la interfaz de inmediato; el generador lo reconstruye desde los fuentes antes de empaquetar. No instala Node.js, XAMPP/MariaDB ni el ejecutable de ClamAV. Al moverlo a otra computadora, instala esos servicios y revisa las rutas absolutas del `.env` restaurado.

Para regenerar este paquete en Windows desde la raíz del proyecto, ejecutar en PowerShell:

```powershell
& .\scripts\prepare-portable-package.ps1
```

El script compila el cliente, toma y restaura una copia temporal de la base activa, valida su estructura y migraciones, cifra la base y el `.env`, y recién entonces reemplaza los dos ZIP. Si la verificación falla, no se genera un ZIP maestro nuevo.

## Recuperar la base y configuración del ZIP maestro

1. Extraer el ZIP en una carpeta confiable y configurar `BACKUP_ENCRYPTION_KEY` desde el gestor seguro antes de descifrar. No guardes la clave dentro del ZIP.
2. Descifrar el `.env` a un archivo nuevo:

```powershell
npm run backup:decrypt -- Backup/master-snapshot/environment.env.aes256gcm .env
```

3. Preparar MySQL/MariaDB y descifrar el volcado completo:

```powershell
npm run backup:decrypt -- Backup/master-snapshot/database.sql.aes256gcm Backup/master-snapshot/database.sql
cmd.exe /d /c '"C:\xampp\mysql\bin\mysql.exe" --user=<usuario> -p < "Backup\master-snapshot\database.sql"'
```

El volcado se generó con `mysqldump` incluyendo bases, rutinas, triggers y eventos, y se restauró en una base temporal antes de empaquetarse. Los adjuntos que guarda la aplicación en MariaDB (comprobantes, documentación y fotografías del carrusel) viajan dentro de ese volcado. El reporte `Backup/master-snapshot/restore-report.json` registra el hash y el número de tablas verificado, sin incluir filas personales.

## Requisitos del servidor

- Node.js 20.19 o posterior, o Node.js 22.12 o posterior, con npm.
- MySQL 8 o compatible con MariaDB 10.4 o posterior y una base dedicada.
- HTTPS y un dominio configurado para Google OAuth si se habilita ese acceso.

## Puesta en marcha

1. Extraer `SistemaComedor2027.zip` en el servidor.
2. Crear una base de datos y un usuario MySQL limitado a esa base. No reutilizar la contraseña del equipo de desarrollo.
3. Configurar las variables desde el panel de secretos del proveedor. Para una instalación manual, copiar `.env.example` a `.env` fuera del ZIP y completar los valores:

```dotenv
NODE_ENV=production
PORT=4000
HOST=127.0.0.1
APP_URL=https://comedor.example.edu.ar
DATABASE_URL=mysql://usuario:clave@host:3306/basecomedorunca2026
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_CALLBACK_URL=https://comedor.example.edu.ar/auth/google/callback
SESSION_SECRET=
QR_SIGNING_SECRET=
TOTP_ENCRYPTION_SECRET=
DEMO_MODE=false
```

Usar secretos aleatorios, distintos entre sí y de al menos 32 caracteres. Generar cada valor en el servidor o en el administrador seguro de secretos; no subir `.env` a repositorios ni incluirlo en ZIP compartidos. `TOTP_ENCRYPTION_SECRET` debe respaldarse de forma privada: perderlo impide descifrar los factores TOTP.

4. En Google Cloud, registrar exactamente el callback HTTPS configurado arriba.
5. Instalar desde el lockfile y preparar la base:

```powershell
npm ci
npm run db:migrate
npm run db:seed
npm run build
npm start
```

`tsx` es una dependencia de producción, por lo que `npm start` funciona también cuando npm omite `devDependencies`. El seed es repetible y no crea cuentas de demostración si `DEMO_MODE=false`.

6. Configurar el proxy HTTPS para enviar tráfico al puerto Node y establecer `X-Forwarded-Proto`. Express sirve el cliente compilado de `dist/` y las rutas API desde el mismo proceso. Si el proxy corre en el mismo host, conservar `HOST=127.0.0.1`; si corre en otro contenedor/host, usar una interfaz privada y restringir el acceso por firewall, nunca exponer directamente el puerto de Express a Internet.
7. Verificar `https://comedor.example.edu.ar/ready`; debe responder `200` con `ready: true` y `database: connected`.

## Conexión y códigos QR

`APP_URL` es la dirección canónica del sitio. Debe apuntar al mismo dominio HTTPS institucional desde todas las redes; el QR de acceso usa esa URL configurada y no descubre ni publica direcciones IP de la red local. No se debe cambiar dinámicamente el origen del frontend: eso puede invalidar cookies de sesión, OAuth y almacenamiento del navegador. La aplicación detecta desconexión y recuperación, vuelve a consultar los datos activos sin recargar la página y no reenvía automáticamente operaciones para evitar duplicados.

### Dominio institucional pendiente

Propuesta para validar con TI: `https://comedor.unca.edu.ar`. Alternativa informada: `https://comedoruniversitario.unca.edu.ar`. La alternativa no resolvió DNS durante la validación. No configurar ninguna de estas direcciones en `APP_URL` ni habilitar el QR hasta que la Universidad confirme el dominio oficial, publique su registro DNS y configure un certificado HTTPS válido.

El endpoint de invitación no genera un QR si `APP_URL` es HTTP, localhost, incluye credenciales, parámetros o fragmentos. En producción, configurar el dominio institucional real antes de habilitar o compartir el QR; no usar la dirección de ejemplo de esta guía.

El QR de transferencia permanece como la imagen bancaria oficial guardada en la base de datos. Al reconectar, se vuelve a consultar su estado; no se modifica ni se genera un sustituto. Los formularios no enviados permanecen en la pestaña abierta y pueden reintentarse manualmente cuando el sistema vuelve a estar disponible. No se guardan contraseñas, tokens ni datos de pago en el almacenamiento local del navegador.

## Datos de comidas

Para instalar la aplicación completa, ejecutar `db:migrate` y `db:seed`; eso agrega el catálogo de 500 comidas a la tabla especializada y al constructor de menús sin borrar los alimentos actuales. `database/comidas_500.sql` es una opción independiente para phpMyAdmin, no reemplaza las migraciones del resto de la aplicación.

Los valores de costo y nutrición incluidos son orientativos y deben validarse institucionalmente antes de usarse para decisiones alimentarias o presupuestos.
