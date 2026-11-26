# Resguardo de herramientas de producción

Acceso: menú **Herramientas** en escritorio; **Más → Herramientas** en móvil.

1. Facilities registra tipos, unidades con código visible, marca/modelo/serie, y carritos físicos.
2. El supervisor marca las herramientas en un checklist e indica la cantidad de cada tipo, área, trabajo y fechas. No selecciona modelo ni unidad.
3. Facilities elige carrito y unidades disponibles. El sistema reserva cada unidad y evita asignaciones dobles.
4. Al completar todas las cantidades se marca **Listo**. Se imprime el vale para firma y se registra receptor y referencia del acuse al entregar.
5. Se recibe cada unidad por separado. Una herramienta dañada pasa a **Reparación**; una no devuelta sigue asignada y mantiene abierto el vale. Registrar la incidencia en Observaciones.
6. Después de reparar, Facilities cambia el estado de la unidad a **Disponible**. El historial registra las operaciones.

La primera versión usa códigos visibles y captura manual. No incluye tags, rastreo, integración automática con OTs ni firma electrónica. El acuse es una referencia al comprobante físico. La web y la instalación PWA usan la misma base; Actualizar consulta los cambios de otros dispositivos.

## Autorización

`tool_store.members` guarda los permisos efectivos independientemente del perfil público, cuyas políticas heredadas permiten ediciones amplias. Se habilitaron los perfiles activos existentes al instalar: admin/supervisor como Facilities, supervisor_zona como solicitante y gerencia como consulta. Nuevos usuarios o cambios de acceso requieren actualizar esta tabla desde una sesión administrativa confiable, verificando su identidad. No sincronizar permisos automáticamente desde campos editables del perfil.

Las tablas están en esquema privado sin permisos directos para clientes, con RLS habilitado y sin políticas permisivas (los avisos informativos de RLS sin política son intencionales). La RPC pública es SECURITY INVOKER; llama a un servicio privado que verifica auth.uid(), membresía, propiedad del vale y cada transición. Se serializan escrituras y hay índices únicos para herramienta/carrito activos. No utilizar la service-role key en el cliente.

`database/tool-custody.sql` contiene la instalación consolidada para una base nueva; ya está aplicada al proyecto actual. No ejecutar nuevamente sobre la misma base. Las pruebas SQL usan transacción con rollback y no dejan solicitudes ficticias. Las secuencias de folios pueden tener saltos después de pruebas o transacciones fallidas.

## Verificación

- SQL: ejecutar `tests/tool-custody.sql` en una sesión administrativa; prueba permisos y flujo completo con rollback.
- Interfaz: instalar Playwright y Chromium, y ejecutar `node tests/tool-custody-ui.cjs`. `CHROMIUM_PATH` permite indicar el ejecutable. Usa datos simulados, sin login ni escrituras reales.
- Comprobar sintaxis de scripts e integración de navegación antes de publicar.
- Inventario inicial vacío: capturar unidades reales antes de preparar carritos. Los tipos predefinidos son categorías, no existencias.
