# Pausa · Luxury Candles & Slow Living

## Guía de configuración y lanzamiento en El Salvador

10 de diciembre de 2026 · Valores de referencia en dólares estadounidenses.

Empieza con el catálogo y un pedido ficticio. Después conecta tus cuentas en modo de prueba. El paso a ventas reales llega cuando puedas conciliar un cobro, comprobar el inventario y coordinar la entrega del mismo pedido desde tu panel.

## 1. Prepara el entorno de prueba

1. Para renovar la autorización de Higgsfield, abre **Configuración → Plugins → Higgsfield**, selecciona la cuenta conectada y usa **Reconectar** si aparece. Después vuelve al chat donde estás preparando Pausa. [Reconectar una aplicación](https://help.openai.com/en/articles/20001494-connecting-and-managing-app-accounts-in-chatgpt) · [Conectar Higgsfield](https://higgsfield.ai/creator-hub/help-center/integrations/how-do-i-connect-higgsfield-to-ai-agent)
2. Cuando tengas el enlace de Pausa en Higgsfield, ábrelo desde un teléfono y un ordenador. Recorre el catálogo, agrega una vela, cambia su cantidad, crea una vela personalizada y completa un pedido ficticio. Usa un correo de prueba y una dirección inventada.
3. Confirma los datos que luego aparecerán en la tienda. Revisa nombre comercial, fotos aprobadas, precios, unidades, tipos de cera, variantes de fragancia, capacidad de los recipientes y costo de entrega. Mantén la preparación de las velas personalizadas en aproximadamente siete días, sujeta al curado. Habilita la entrega de cada encargo cuando esté listo.

### Abre el proyecto central en Supabase

1. Entra con tu cuenta autorizada al proyecto Pausa de Supabase, creado para pruebas bajo el plan Free. Guarda el acceso a la cuenta y sus códigos de recuperación en tu gestor de contraseñas. [Panel de Pausa](https://supabase.com/dashboard/project/mqcyisouralizyrlgfgh)
2. El esquema de prueba está instalado. El catálogo contiene Stillness, Grounded, Soft Moments y Renewal. La comprobación remota confirmó que una visita sin cuenta puede leer el catálogo y tiene bloqueados el acceso a pedidos y su creación. Conserva `supabase/001_fase_1.sql` como respaldo. Si más adelante necesitas reproducir la instalación en un **proyecto de pruebas nuevo**, abre **SQL Editor → New query**, pega el contenido del archivo y ejecútalo allí una vez.
3. El puesto de administración de la tienda queda pendiente hasta que el inicio de sesión esté listo. En ese momento puedes crear o invitar a tu usuario en **Authentication → Users** y verificar el correo. Para asignarle el rol, copia su identificador y ejecuta lo siguiente en **SQL Editor**, sustituyendo `UUID_DE_TU_USUARIO_VERIFICADO` por ese identificador. [Usuarios de Supabase Auth](https://supabase.com/docs/guides/auth/managing-user-data)

   ```sql
   insert into pausa_private.staff (user_id)
   values ('UUID_DE_TU_USUARIO_VERIFICADO')
   on conflict do nothing;
   ```

4. Si la interfaz admite conexión a Supabase, utiliza **Project URL** y la clave **Publishable** en los campos de configuración indicados en su entrega. Configura las URL permitidas de Auth para el enlace de prueba y, más adelante, para el dominio definitivo. Una migración prepara la base de datos. La interfaz requiere su propia conexión para usarla. Mantén las claves **Secret** en el entorno seguro del servidor. [Claves de Supabase](https://supabase.com/docs/guides/getting-started/api-keys) · [URL de redirección](https://supabase.com/docs/guides/auth/redirect-urls)
5. Verifica desde una ventana privada que cualquier cliente puede ver el catálogo, que una cuenta de prueba solo ve sus pedidos y que leer la lista de suscriptores, editar el inventario y administrar pedidos requiere la cuenta autorizada. Mantén `pausa_private` fuera de los esquemas expuestos en la API. Pide que las políticas de acceso por fila, llamadas RLS, y los permisos de la API se comprueben en cada tabla expuesta. Activa la autenticación multifactor antes de administrar datos reales. [Políticas RLS](https://supabase.com/docs/guides/database/postgres/row-level-security) · [Acceso a la API](https://supabase.com/docs/guides/api/securing-your-api) · [Autenticación multifactor](https://supabase.com/docs/guides/auth/auth-mfa)

El esquema de prueba admite pedidos con cuentas de correo verificadas. La entrega programada usa un recargo ilustrativo de US$4.50 y valida la zona. Se comprobó en Supabase el cálculo de un pedido mixto, el plazo de siete días, la protección contra pedidos duplicados y el aislamiento de pedidos entre cuentas. La prueba se revirtió y el inventario volvió a su valor inicial. Las suscripciones se registran como pendientes de confirmación. Las pruebas desde la tienda y con cobros, avisos y horarios de Google Calendar quedan pendientes hasta conectar la interfaz y los proveedores.

## 2. Activa las integraciones en modo de prueba

### Cobro con tarjeta y depósito bancario

1. Confirma qué banco lleva tu cuenta empresarial. **Wompi El Salvador** admite una cuenta de Banco Agrícola elegible y activa. Si operas con BAC, consulta su afiliación para comercio electrónico y pide por escrito las condiciones, el acceso a pruebas, la confirmación automática de pagos y los plazos de liquidación. [Alta y preguntas de Wompi](https://wompi.sv/soporte/faq) · [Afiliación de comercios BAC](https://ayuda.baccredomatic.com/para_empresas_o_negocios/comercios_afiliados/afiliar-un-comercio?country=es-sv)
2. Para Wompi, regístrate como persona natural o jurídica según tu negocio y completa la verificación con el proveedor. Para una empresa, prepara la documentación vigente del representante legal. En el panel elige **Mis Cuentas Bancarias**, registra la cuenta de Banco Agrícola y confirma que quedó activa. Revisa la comisión aplicable, posibles retenciones, contracargos, reembolsos y calendario de abonos en el contrato antes de activarlo. [Registro y depósito](https://wompi.sv/soporte/faq) · [Condiciones de comercios](https://wompi.sv/TerminosCondiciones/Comercio)
3. Crea el aplicativo del comercio en su panel, ponlo en **Desarrollo** y guarda las credenciales en el servidor. El enlace de pago con el importe generado por el servidor lleva al cliente a la página de Wompi para introducir su tarjeta. Configura la página de regreso y la URL del webhook, que es el aviso automático de Wompi a tu tienda. Ejecuta las pruebas indicadas en su documentación y comprueba que el webhook marca `EsProductiva` como `false`. [Enlace de Pago](https://docs.wompi.sv/metodos-api/enlace-de-pago) · [Transacciones de prueba](https://docs.wompi.sv/metodos-api/transaccion_prueba)
4. Pide que el servidor compruebe la firma del webhook y concilie el identificador, importe, comercio, estado y modo de la transacción con el pedido antes de actualizarlo. El flujo de venta registra cada referencia de pago una sola vez. Debe poder retener stock mientras se completa el pago, liberar la reserva si caduca o se cancela, y confirmar stock y pedido juntos cuando proceda. Prueba también un rechazo, el retorno del navegador sin confirmación, y dos copias del mismo aviso. [Validación del webhook](https://docs.wompi.sv/webhook/validar-webhook)
5. Después de aprobar las pruebas, habilita la producción y haz un pedido de importe pequeño con una persona autorizada. Comprueba el resultado en el panel, el descuento de stock, los avisos y el abono neto en tu banco. Prueba la cancelación o el reembolso de acuerdo con el procedimiento de tu comercio antes de abrir ventas generales. [Condiciones de comercios](https://wompi.sv/TerminosCondiciones/Comercio)

### Imágenes de velas con Google AI

La tienda independiente de Higgsfield permite recorrer el personalizador en la fase de prueba. Para ofrecer generación de imágenes de Google a los clientes, aloja esa función en un entorno compatible con esa integración, como Vercel, y vincúlala al mismo proyecto de Supabase.

1. Crea un proyecto comercial en Google AI Studio, revisa la facturación y genera una clave. Guárdala en el servidor. La documentación de Google dirige a los modelos de imagen de Gemini Nano Banana para sustituir Imagen. Elige un modelo vigente y valida cuatro ejemplos de encuadre, materiales y colores antes de conectar la tienda. [Clave de Gemini](https://aistudio.google.com/docs/api-key) · [Migración desde Imagen](https://aistudio.google.com/docs/imagen)
2. La tienda guarda la cera, la fragancia y el recipiente elegidos. El servicio de imágenes recibe esas opciones y devuelve una vista previa que se vincula al pedido, previa aprobación del cliente. Muestra el plazo de preparación y el precio calculado por el catálogo antes de aprobar. En un error, conserva las elecciones y permite volver a intentar. Usa un límite de solicitudes y un presupuesto de consumo. [Generación de imágenes de Gemini](https://aistudio.google.com/docs/image-generation)

### Agenda de entregas y Uber

1. Crea un calendario exclusivo para entregas y fija la zona horaria `America/El_Salvador`. Activa Google Calendar API en Google Cloud, configura el acceso OAuth del servidor y autoriza solo la disponibilidad y el acceso a los eventos de ese calendario que el flujo requiera. En la tienda se muestran horas libres, con los detalles del calendario reservados al negocio. [Permisos de Calendar](https://developers.google.com/workspace/calendar/api/auth) · [Consulta de disponibilidad](https://developers.google.com/workspace/calendar/api/v3/reference/freebusy/query)
2. Configura el recargo y las cuatro zonas del brief, **Santa Tecla, Antiguo Cuscatlán, Santa Elena y Escalón**. Para las velas en stock, ofrece horarios autorizados durante las próximas 24 horas si hay cupo. Reserva el horario en el sistema de pedidos para evitar duplicados y confirma la creación del evento antes de prometer la hora. Los encargos personalizados aparecen en la agenda una vez marcados como listos. [Creación de eventos](https://developers.google.com/workspace/calendar/api/v3/reference/events/insert)
3. Para Uber, muestra un enlace para abrir el servicio y los pasos de recogida una vez que el pedido esté listo. El cliente verifica disponibilidad en la app, lo solicita y paga el transporte. Usa **Bosques de la Escalón** como zona de origen y comparte la dirección exacta de forma privada. Antes de abrir esa opción, verifica la solicitud desde un teléfono en la ubicación real y confirma las condiciones de traslado y embalaje del servicio. [Uber Flash de Central en El Salvador](https://help.uber.com/es/business/article/qu%C3%A9-es-uber-flash-en-central-?nodeId=aa1cc805-7cde-4289-8705-d96caeb28069)

### Avisos de pedidos por WhatsApp y correo

1. En Meta Business, configura la cuenta de WhatsApp Business Platform y su número emisor. Comprueba en el panel cómo incorporar el número si ya se usa en la aplicación. Usa un destinatario de prueba primero, registra el consentimiento para recibir mensajería y prepara una plantilla de utilidad para nuevos pedidos. Configura el número del brief como destinatario de la alerta interna. Usa un token de producción del servidor y conserva el estado de entrega de cada aviso. [WhatsApp Business Platform](https://developers.facebook.com/documentation/business-messaging/whatsapp/overview/) · [Plantillas](https://developers.facebook.com/docs/graph-api/reference/whats-app-business-account/message_templates)
2. Para el correo puedes usar Resend. Agrega un dominio de tu negocio, copia los registros DNS de validación que te indique el proveedor y verifica el remitente. Configura el correo del brief como destinatario interno en los ajustes privados. En pruebas, confirma recepción, enlaces y formato. [Verificar un dominio de correo](https://resend.com/docs/dashboard/domains/introduction)
3. Envía los avisos después de registrar el cambio de estado del pedido. Reintenta fallos de entrega con la misma referencia y muestra en el panel el último estado del aviso. Una confirmación del pedido y una comunicación de marketing requieren configuraciones de audiencia distintas.

### The Slow Living Journal

1. Usa una casilla voluntaria, desmarcada por defecto, en la compra y un formulario en portada. Conserva el consentimiento con fecha y origen. Prueba que el enlace de baja excluya esa dirección antes del siguiente envío.
2. Configura un borrador semanal en el panel. El agente prepara asunto, preencabezado y texto sobre rituales, escritura personal, aromas o meditación. Revisa fuentes, tono y afirmaciones de bienestar. El envío comienza tras tu aprobación explícita. Haz la primera prueba con una lista interna. [Envío de campañas en Resend](https://resend.com/docs/dashboard/broadcasts/introduction)

## 3. Opera el negocio desde el panel privado

| Tarea | Qué revisar |
| --- | --- |
| Actualizar el catálogo | Cambia precio, fotos y disponibilidad. Comprueba la ficha como visitante en otra ventana. |
| Reponer unidades | Registra la entrada y comprueba la cantidad disponible, las reservas y los avisos de stock bajo. |
| Atender pedidos | Verifica el pago, marca preparación y entrega, e inspecciona el estado de los avisos. |
| Gestionar velas personalizadas | Revisa el diseño aprobado, la combinación y el plazo de curado. Habilita la entrega cuando el pedido esté listo. |
| Publicar una promoción | Configura importe y vigencia. Comprueba el total del carrito antes de activarla. |
| Enviar el Journal | Abre el borrador, envíate una prueba y aprueba la edición para suscriptores activos. |

El agente de diseño prepara imágenes. El de inventario señala faltantes. El de pedidos y entregas ayuda con avisos y excepciones. El de contenido prepara borradores. Los cambios de cobro y las existencias se sustentan en reglas verificables del servidor y en el historial de operaciones.

## 4. Publica la web y luego evalúa las tiendas móviles

1. Reemplaza los datos de prueba por el catálogo real en un entorno de producción. Define datos del negocio, términos de compra, cambios, entregas y privacidad. Verifica el acceso administrativo, las copias de seguridad, la restauración y la retirada temporal del cobro desde el panel o mediante la configuración de la tienda.
2. En Higgsfield, comparte el enlace HTTPS que da el servicio. Para un dominio propio, confirma compatibilidad con soporte antes de comprarlo. Si la versión se aloja en Vercel, importa el código en un proyecto de tu equipo, configura las variables privadas, añade el dominio, aplica los registros DNS solicitados y verifica HTTPS. Usa ese dominio en Supabase Auth, OAuth, pagos y enlaces de correo. [Dominios en Higgsfield](https://higgsfield.ai/creator-hub/help-center/tools/what-are-higgsfield-apps) · [Añadir dominio en Vercel](https://vercel.com/docs/domains/working-with-domains/add-a-domain)
3. Para instalarla como aplicación web progresiva (PWA), comprueba el manifiesto, los iconos y el inicio desde pantalla de inicio. En iPhone, prueba **Safari → Compartir → Añadir a pantalla de inicio**. En Android, usa Chrome y prueba la opción de instalar o añadir a inicio. Verifica que la tienda muestre un estado pendiente o recuperable si se pierde la conexión durante la compra. [Instalación de PWA](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Installing)
4. Para iOS, inscribe al negocio en Apple Developer, prepara una aplicación con funcionalidad suficiente, crea la ficha en App Store Connect, declara el uso de datos y prueba el paquete firmado con TestFlight antes de enviarlo a revisión. En Android, verifica la cuenta en Play Console, prepara el paquete firmado, carga la ficha y declaraciones de datos, y usa la pista de prueba correspondiente. Google exige a las cuentas personales nuevas cubiertas por su política una prueba cerrada con 12 participantes inscritos durante 14 días consecutivos antes de solicitar acceso a producción. [Membresía Apple](https://developer.apple.com/programs/whats-included) · [Revisión de Apple](https://developer.apple.com/app-store/review/guidelines/) · [Play Console](https://support.google.com/googleplay/android-developer/answer/6112435?hl=es) · [Pruebas cerradas de Google Play](https://support.google.com/googleplay/android-developer/answer/14151465?hl=es)
5. La web y las versiones móviles comparten los mismos clientes, pedidos e inventario en Supabase. Para la venta de velas físicas, el cobro sigue por la pasarela de la tienda conforme a las reglas de bienes físicos de Apple y Google. [Reglas de cobro de Apple](https://developer.apple.com/app-store/review/guidelines/#payments) · [Política de pagos de Google Play](https://support.google.com/googleplay/android-developer/answer/9858738?hl=es)

## 5. Pruebas antes de abrir ventas

| Prueba | Resultado esperado |
| --- | --- |
| Pedido en móvil con una vela en stock | El total en USD coincide en carrito, confirmación y panel. |
| Dos clientes intentan comprar la última unidad | Se confirma un pedido y el otro recibe un mensaje de disponibilidad. |
| Pago rechazado, webhook duplicado o usuario que cierra la pestaña | El rechazo conserva la venta sin confirmar, el duplicado no descuenta dos veces y un pago válido se concilia aunque se cierre la pestaña. |
| Vela personalizada | El cliente aprueba la vista previa y el pedido conserva sus elecciones, el importe y el plazo. El pedido se agenda cuando está listo. |
| Entrega fuera de zona o franja ocupada | La tienda bloquea ese horario y muestra las opciones disponibles. |
| Correo, WhatsApp y newsletter | Cada aviso llega al destinatario de prueba. La suscripción opcional y la baja se reflejan en el siguiente envío. |
| Cliente y administrador | Un cliente ve solo sus pedidos. La cuenta autorizada accede al panel, quedan registrados los cambios y una sesión revocada pierde el acceso. |
| Compras y atención del negocio | La transferencia neta, el inventario y el seguimiento coinciden para una compra y una devolución de prueba autorizadas. |

Guarda el identificador de cada prueba, su fecha, resultado y captura. Completa cualquier prueba fallida antes de activar ventas reales.

## 6. Presupuesto operativo

| Servicio | Referencia pública o condición que debes confirmar |
| --- | --- |
| Supabase | Free de US$0 para pruebas, con límites y posibles pausas por inactividad. Pro desde US$25 al mes. Proyectos adicionales y consumo pueden incrementar el total. [Tarifas](https://supabase.com/pricing) |
| Higgsfield | El constructor está disponible en planes de pago según su documentación. El costo en créditos depende del trabajo y de los recursos visuales. Confirma en tu cuenta los créditos y las condiciones del alojamiento. [App Builder](https://higgsfield.ai/creator-hub/changelog/2026-06) |
| Vercel, si se usa | Pro tiene un cargo base publicado de US$20 al mes. Consumo adicional y dominio pueden sumar cargos. [Plan Pro](https://vercel.com/docs/plans/pro-plan) |
| Wompi El Salvador | Publica 3.50% para compras normales y una calculadora con la comisión y retenciones aplicables. Confirma la tarifa contractual y el monto liquidado. [Oferta oficial](https://wompi.sv/) · [Calculadora](https://wompi.sv/tarifas) |
| Google AI | Aproximadamente US$0.0336 por imagen de salida de 1K en el ejemplo publicado para Gemini 3.1 Flash Lite Image estándar, más las entradas y el texto procesado según el modelo. Cien imágenes serían aproximadamente US$3.36 en salida de imagen. [Precios de Gemini](https://aistudio.google.com/docs/pricing) |
| Google Calendar | El nivel estándar de la API aplica cuotas y Google indica que su uso no genera cargos de Google Cloud en ese nivel. Los planes de Workspace y configuraciones de mayor escala se cotizan aparte. [Cuotas de Calendar](https://developers.google.com/workspace/calendar/api/guides/quotas) |
| WhatsApp Business Platform | El total depende de categoría, mercado del destinatario, número de mensajes facturables y cargos de un intermediario, si lo usas. [Precios de Meta](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing/) |
| Correo | Resend publica un plan transaccional gratuito limitado a 3,000 envíos al mes y 100 al día. El newsletter tiene una tarifa propia según contactos y plan. [Precios de Resend](https://resend.com/pricing) |
| Uber y dominio | La app de Uber muestra el importe del envío según disponibilidad y destino. El registrador del dominio publica precio de compra y renovación. [Uber Flash](https://help.uber.com/es/business/article/qu%C3%A9-es-uber-flash-en-central-?nodeId=aa1cc805-7cde-4289-8705-d96caeb28069) |
| Tiendas móviles | Apple Developer Program publica US$99 por año. Google Play Console publica US$25 de registro por única vez. [Apple](https://developer.apple.com/programs/whats-included) · [Google Play](https://support.google.com/googleplay/android-developer/answer/6112435?hl=es) |

Las tarifas de referencia pueden cambiar. Confirma el importe en la cuenta de cada servicio antes de activar facturación. Los costos de cera, envases, embalaje, entregas propias y comisiones forman parte de tu margen por pedido.
