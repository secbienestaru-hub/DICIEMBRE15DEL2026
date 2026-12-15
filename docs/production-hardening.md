# Endurecimiento de producción

## Requisitos institucionales

- Publicar el dominio institucional real y configurar `APP_URL` y `GOOGLE_CALLBACK_URL` con HTTPS.
- Usar certificados institucionales válidos y proxy TLS.
- Definir `DB_PASSWORD`, secretos de sesión, QR, TOTP y respaldo mediante un gestor de secretos.
- Mantener `DEMO_MODE=false` y `DEMO_GUEST_MODE=false`.
- Configurar el motor ClamAV con rutas privadas y firmas actualizadas antes de aceptar adjuntos.
- Ejecutar respaldos cifrados y verificar integridad antes de conservarlos.
- Ejecutar `npm run restore:drill` y `npm run audit:verify` en cada ejercicio de continuidad.
- Completar el ingreso humano y MFA institucional antes de habilitar cuentas privilegiadas.

## Fiserv

La integración permanece deshabilitada hasta contar con documentación oficial, credenciales autorizadas,
certificación, firma, replay protection, webhook HTTPS e idempotencia aprobados. No se habilitan valores
de demostración ni respuestas bancarias simuladas.

## Sellado temporal

La cadena criptográfica local debe preservarse y verificarse periódicamente. El sellado externo RFC3161
o equivalente requiere proveedor institucional autorizado, URL, certificados y política de retención.
