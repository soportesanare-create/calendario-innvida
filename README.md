# Calendario Innvida

Aplicación web para el registro y gestión de citas de pacientes por sede.

## Sedes disponibles
- Toluca
- Morelia
- Narvarte
- Tijuana

## Usuarios
| Usuario   | Contraseña      | Acceso                |
|-----------|-----------------|-----------------------|
| admin     | innvida2026     | Todas las sedes       |
| toluca    | toluca2026      | Solo Toluca           |
| morelia   | morelia2026     | Solo Morelia          |
| narvarte  | narvarte2026    | Solo Narvarte         |
| tijuana   | tijuana2026     | Solo Tijuana          |

## Tecnología
- React + Vite
- Firebase Firestore (base de datos en tiempo real)
- Vanilla CSS

## Cómo subir a GitHub Pages
1. Sube esta carpeta `github/` a tu repositorio de GitHub.
2. Ve a Settings → Pages.
3. En "Source", selecciona la rama y la carpeta raíz donde subiste los archivos.
4. GitHub te dará una URL pública donde cualquiera podrá acceder al calendario.

## Desarrollo local
```bash
cd app
npm install
npm run dev
```

## Activar el borrado de citas para el administrador

En el calendario, entra como `admin`, abre una cita existente y pulsa **Borrar cita**. La confirmación muestra el paciente, la sede, la fecha y la hora y pide únicamente la contraseña. El calendario usa `bi.mx@innvida.es` para verificarla en Firebase. Después del borrado, el calendario se actualiza en tiempo real.

1. En Firebase Console, abre el proyecto `calendario-innvida`. En **Authentication → Sign-in method**, verifica que el proveedor **Correo electrónico/contraseña** esté habilitado. En **Authentication → Users**, verifica que exista la cuenta `bi.mx@innvida.es` y copia su UID. La contraseña ingresada en la confirmación debe coincidir con la de esa cuenta de Firebase.
2. En **Firestore Database → Rules**, integra la regla siguiente dentro de `match /databases/{database}/documents`. Si ya existe un bloque para esa ruta, añade el permiso de borrado en el mismo bloque. Sustituye `UID_ADMIN_FIREBASE` por el UID copiado.

   ```text
   match /sedes/{sede}/appointments/{cita} {
     allow delete: if request.auth != null
                   && request.auth.uid == 'UID_ADMIN_FIREBASE';
   }
   ```

3. Conserva las condiciones actuales de lectura, creación y actualización. Para esta ruta, limita cada `allow write` o `allow delete` que también conceda borrado, incluidos los de rutas comodín. Si un `allow write` existente da acceso general a las citas, conserva su condición para `create, update` y deja `delete` sujeto a la regla del UID. Las reglas permisivas que se solapan se combinan con OR.
4. Publica las reglas junto con esta versión del calendario. En el simulador de reglas de Firebase, comprueba `delete` en `/sedes/toluca/appointments/cita-de-prueba` con el UID autorizado, con otro UID y sin autenticación. Solo el UID autorizado debe obtener permiso. Comprueba también que las reglas de lectura, creación y actualización funcionan como antes.

El cambio de sede también pide autorización de Firebase porque retira el documento de la sede de origen. La creación en la sede de destino y la retirada en la de origen se guardan juntas.
