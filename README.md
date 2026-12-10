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

## Borrar una cita desde el calendario

Entra como `admin`, abre una cita existente y pulsa **Borrar cita**. El botón ejecuta el borrado en ese momento y el calendario se actualiza en cuanto Firestore lo guarda. Si falla, la cita queda abierta con el mensaje correspondiente.

El perfil del calendario controla la visibilidad del botón. Firestore aplica después las reglas publicadas de la base de datos. Si las reglas requieren una identidad de Firebase para borrar, rechazarán esta solicitud directa del calendario.

El cambio de sede conserva su flujo de verificación de Firebase y guarda la creación en la sede de destino y la retirada de la cita de origen en una sola operación.
