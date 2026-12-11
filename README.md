# Pausa · Velas y rituales

Prototipo instalable (PWA) en español para evaluar un catálogo de velas, la personalización y los pedidos de prueba. Muestra precios en USD. Las fotografías son referencias ilustrativas generadas con ImageGen. La vista previa de la vela personalizada usa imágenes de referencia.

## Vista local

Sirve esta carpeta con un servidor web estático (por ejemplo, `npx serve .`). Para instalarla, abre el origen HTTPS en tu navegador y elige instalar la aplicación o añadirla a la pantalla de inicio.

## Datos y entorno

El catálogo y las pruebas usan Supabase. El código cliente solo contiene una clave publicable. Las políticas del esquema limitan el acceso a pedidos, suscriptores y administración. La copia para reproducir el ambiente de prueba se encuentra en `supabase/001_fase_1.sql`. No la vuelvas a ejecutar en un ambiente donde ya esté instalada. Para habilitar el registro general, configura SMTP propio y autoriza el dominio de retorno en Supabase Auth.

Publica la carpeta raíz como un sitio estático en Vercel. `vercel.json` conserva el modo no indexado del prototipo. Consulta `docs/Guia-de-configuracion.md` para preparar un lanzamiento comercial, configurar servicios y habilitar cobros. El checkout actual solo registra pedidos de prueba y nunca solicita tarjetas ni procesa pagos.
