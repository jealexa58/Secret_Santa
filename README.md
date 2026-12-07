# 🎄 Amigo Secreto Navideño · Listas Privadas por Familia

Aplicación web frontend en **React + TypeScript + Tailwind CSS** con persistencia segura en **Supabase** (con respaldo automático en **Modo Demo Local**), ambiente navideño con nieve cayendo y luces festivas, y separación estricta entre **Portal Familiar** y **Perfil Administrador**.

## Funcionalidades principales

- **Aislamiento total entre familias**: las familias **no pueden ver ni descubrir** que existen otras listas. Solo ingresan a su propia lista mediante el código o enlace directo de invitación.
- **Perfil Administrador centralizado**:
  - Protegido con contraseña maestra (hash bcrypt en PostgreSQL / Supabase).
  - Permite crear y gestionar múltiples listas familiares independientes (presupuesto, fecha, exclusiones por hogar o parejas, reenvío de enlaces/PINs por WhatsApp y ejecución del sorteo).
- **Seguridad Cero Spoilers + Protocolo de Riesgo del Evento (Break-Glass)**:
  - En operación normal, **ni siquiera el administrador puede ver los emparejamientos** del sorteo.
  - Únicamente si surge un riesgo real para el evento (cancelación de última hora, enfermedad, conflicto grave), el administrador puede activar el **Protocolo de Riesgo** re-autenticándose, justificando el motivo y eligiendo consultar solo 1 participante afectado (recomendado) o la lista completa. Cada activación queda grabada permanentemente en la tabla de auditoría `santa_emergency_audit`.
- **Cuestionario interactivo de Regalo y Postre (3 pasos)**:
  - Datos familiares y hogar/sub-familia.
  - Perfil de Regalo (categorías, estilo, tallas, colores, pasatiempos, lista de deseos con enlaces y qué evitar).
  - Perfil de Postre (sabores, formato, dulzor, **alerta destacada de alergias/restricciones**, bebida ideal, postre soñado y qué evitar).
- **Diseño navideño inmersivo**: fondo invernal nocturno, guirnalda de luces navideñas animadas y caída de nieve suave en canvas (con botón para pausar/activar).

## Configuración con Supabase

1. Crea un proyecto gratuito en [Supabase](https://supabase.com/).
2. Abre el **SQL Editor**, pega todo el contenido de [`supabase/schema.sql`](./supabase/schema.sql) y ejecútalo.
3. Copia `.env.example` a `.env` con tus credenciales (`VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`).
4. Ejecuta:
   ```bash
   npm install
   npm run dev
   ```
5. Haz clic en **Administrador** en la barra superior para configurar por primera vez tu nombre y contraseña maestra de administrador y crear las listas privadas de cada familia.
