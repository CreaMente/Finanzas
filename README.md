# Mis Finanzas Quincenales

Organizador personal y en pareja de ingresos y pagos quincenales (**Quincena del 15** y **Quincena del 30**) en Pesos Dominicanos (`RD$`) y Dólares (`US$`), listo como PWA instalable en Android/iPhone y empaquetable a APK nativo con Capacitor.

## Documentación completa
- Lee [`ESPECIFICACION_COMPLETA.md`](./ESPECIFICACION_COMPLETA.md) para toda la especificación funcional, datos iniciales, esquema Firestore y guía para Claude.
- Versión PDF lista para imprimir o compartir: [`public/mis-finanzas-especificacion-completa.pdf`](./public/mis-finanzas-especificacion-completa.pdf).
- Paquete completo en un solo archivo: [`public/mis-finanzas-app-completa.zip`](./public/mis-finanzas-app-completa.zip).

## Ejecutar en local
```bash
npm install
npm run dev
```

## Verificar compilación y pruebas
```bash
npx tsx --test src/utils/finance.test.ts
npm run lint
npm run build
```

## Generar APK Android e iOS con Capacitor
```bash
npm install @capacitor/core @capacitor/cli @capacitor/android @capacitor/ios
npx cap init "Mis Finanzas" "com.misfinanzas.quincenales" --web-dir=dist
npm run build
npx cap add android
npx cap add ios
npx cap sync
cd android && ./gradlew assembleDebug
# APK generado en: android/app/build/outputs/apk/debug/app-debug.apk
```
