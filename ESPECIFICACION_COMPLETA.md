# Especificación Completa — Mis Finanzas Quincenales

> Documento técnico y funcional completo para desarrolladores o para entregar a Claude y generar la aplicación nativa (Android `.apk` / iOS) conservando el 100% de las reglas de negocio.

---

## 1. Objetivo de la Aplicación
Aplicación web progresiva (PWA) y móvil en español para gestionar ingresos y pagos quincenales divididos en **Quincena del 15** y **Quincena del 30**, en Pesos Dominicanos (`RD$`) con soporte y bloqueo histórico para pagos en Dólares (`US$`). Funciona en **Modo Individual** y **Modo Pareja Compartido** en tiempo real entre dos teléfonos (`Android ↔ iPhone` o `Android ↔ Android`).

---

## 2. Datos Precargados Iniciales
- **Ingreso neto predeterminado por quincena:** `RD$ 14,107` (`RD$ 28,214` mensual individual)
- **Tasa inicial de cambio:** `1 US$ = RD$ 60.50` (editable con fecha de actualización)

| Quincena | Servicio | Día | Categoría | Tipo | Monto (RD$) |
| :--- | :--- | :---: | :--- | :--- | :---: |
| Del 15 | Internet | 15 | Servicios | Fijo mensual | 1,230 |
| Del 15 | Luz | 15 | Servicios | Variable (`≈`) mensual | 1,500 |
| Del 15 | Ahorro conjunto | 15 | Ahorro | Fijo mensual | 2,000 |
| Del 15 | Gasolina aprox | 15 | Transporte | Variable (`≈`) mensual | 400 |
| Del 15 | Peluquería | 15 | Personal | Variable (`≈`) mensual | 400 |
| **Subtotal 15** | **5 pagos** | | | **39% del ingreso (Libre: RD$ 8,577)** | **5,530** |
| Del 30 | Plan de IA | 30 | Suscripciones | Fijo mensual | 1,400 |
| Del 30 | Ahorro propio | 30 | Ahorro | Fijo mensual | 2,000 |
| Del 30 | Gasolina aprox | 30 | Transporte | Variable (`≈`) mensual | 400 |
| Del 30 | Peluquería | 30 | Personal | Variable (`≈`) mensual | 400 |
| Del 30 | Apple Music (Monkey) | 30 | Suscripciones | Fijo · Débito automático | 200 |
| Del 30 | Gym | 30 | Salud | Fijo mensual | 1,500 |
| **Subtotal 30** | **6 pagos** | | | **42% del ingreso (Libre: RD$ 8,207)** | **5,900** |
| **TOTAL MES** | **11 pagos** | | | **Libre mensual: RD$ 16,784** | **11,430** |

---

## 3. Reglas de Negocio y Lógica (`src/utils/finance.ts`)
1. **Asignación de Quincena:** Días `1–15` → Quincena del 15; días `16–31` → Quincena del 30. En febrero, el día 30 se ajusta al último día real del mes (`28` o `29`).
2. **Mover o fijar quincena:** Cada pago puede moverse temporalmente por el mes actual (`overrideQuincena`) o fijarse permanentemente (`fixedQuincena`).
3. **Cambio solo este mes vs. permanente:** Al editar un pago se puede cambiar solo el día de ese mes (`overrideDay`) o modificar la plantilla recurrente.
4. **Abonos parciales (`AbonoModal.tsx`):** Cada pago permite registrar abonos parciales (`25%`, `50%`, completar o monto libre). Se acumula en `paidAmount`, calcula `remainingAmountDop`, muestra barra de progreso y marca `paid = true` automáticamente al completar el total.
5. **Montos variables (`≈`):** Permiten escribir y guardar el monto real del mes o confirmar el estimado sin alterar meses futuros.
6. **Conversión y bloqueo histórico `US$`:** Muestra conversión en vivo `RD$` al escribir. Al marcar pagado un servicio en dólares, abre `UsdConfirmModal` para fijar monto USD, tasa y monto exacto RD$ (`confirmedDopAmount`), impidiendo que cambios posteriores de tasa modifiquen pagos ya realizados.
7. **Débito automático y vencidos:** `autoDebit: true` marca cubierto automáticamente cuando `daysUntil <= 0`. Pagos no cubiertos con `daysUntil < 0` se muestran en rojo como vencidos.
8. **Herencia mensual y Saldo Actual:** Meses nuevos heredan ingresos del último mes configurado; `Saldo actual` inicia en 0 para calcular `Después de pagar = Saldo actual − Pendiente`.

---

## 4. Módulos Principales
- **Modo Individual y Modo Pareja (`CoupleProgressBanner.tsx`):**
  - Ingresos separados por Persona 1 (`income15`, `income30`) y Persona 2 (`income15P2`, `income30P2`).
  - Atribución de cada abono por persona (`partner1PaidAmount`, `partner2PaidAmount`, `lastPaidBy`).
  - Ilustración evolutiva SVG de 5 etapas (0–19%, 20–39%, 40–59%, 60–84%, 85–100%) con selector de tema **Casa** o **Mascota**.
  - Vinculación real entre 2 teléfonos mediante código único (`MF-XXXX`) en Firestore (`/couples/{coupleId}` y `/coupleInvites/{code}`).
- **Préstamos, Bauchers y Búsqueda (`LoansView.tsx`):**
  - Alta de préstamos con monto total, cuota de referencia y notas.
  - Registro de cuotas pagadas con fecha (`YYYY-MM-DD`), pagador, referencia y carga de imagen de baucher comprimida en canvas (`src/utils/imageCompress.ts`, máx 900px, JPEG `< 350 KB`).
  - Buscador en tiempo real por fecha, préstamo, banco, nota o monto, y visor lightbox en pantalla completa.
- **Calculadora de Ingresos, Gastos y Simulador (`CalculatorView.tsx`):**
  - Balance real del mes (ingresos, fijos, variables, cuotas de préstamos y ahorro).
  - Simulador *"¿Qué pasa si...?"* para agregar ingresos extras o gastos hipotéticos sin tocar el presupuesto real.
  - Calculador de cuota mensual y quincenal para nuevos préstamos con botón directo al simulador.
- **Notificaciones, Calendario, Pagos Fijos y PWA:**
  - Alertas de vencimiento `<= 2 días` en pantalla y notificaciones vía Service Worker (`src/utils/notifications.ts`).
  - Calendario mensual interactivo (`CalendarView.tsx`).
  - Exportación `.ics` para Google/Apple Calendar (`src/utils/icsExport.ts`).
  - Manifiesto PWA, íconos Android/iPhone y caché offline (`vite-plugin-pwa`).

---

## 5. Esquema Firestore (`firebase-blueprint.json` y `firestore.rules`)
- **Individual:** `/users/{uid}` + subcolecciones `payments`, `months`, `paymentStates`, `loans`, `loanPayments`, `loanVouchers`.
- **Pareja Compartida:** `/couples/{coupleId}` (`memberUids` máx 2 usuarios) + las mismas 6 subcolecciones con `ownerId == coupleId`.
- **Códigos de Invitación:** `/coupleInvites/{inviteCode}` → mapeo directo a `coupleId`.

---

## 6. Prompt Listo para Claude (para compilar APK nativo)
```text
Tengo el código fuente completo en este repositorio (y en mis-finanzas-app-completa.zip) junto con la especificación en ESPECIFICACION_COMPLETA.md.
1. Instala dependencias y ejecuta `npx tsx --test src/utils/finance.test.ts` para verificar cálculos.
2. Configura Capacitor para Android e iOS (`npx cap add android`, `npx cap add ios`, `npx cap sync`) y compila el archivo `.apk` instalable (`./gradlew assembleDebug` o `assembleRelease`).
3. Mantén intactos los datos iniciales (RD$ 14,107 por quincena y los 11 pagos), abonos parciales, modo pareja con Casa/Mascota y código compartido, apartado de préstamos con bauchers buscables por fecha, calculadora y alertas de pagos próximos.
```
