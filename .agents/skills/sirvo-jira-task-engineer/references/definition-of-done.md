# Definición de terminado

## Antes de publicar

- Comprueba cada criterio de aceptación con evidencia asociada al código validado. Cubre el flujo normal, errores, límites y regresiones pertinentes. Ejecuta las pruebas del componente y la suite completa cuando sea viable.
- Ejecuta lint, verificación de tipos, build y análisis estático disponibles y pertinentes. Registra comandos, resultados y omisiones. Si un fallo es preexistente, confírmalo contra la base comparable y documenta su impacto. Una comprobación obligatoria fallida o sin verificación impide el cierre. Conserva los controles de calidad y las pruebas durante la validación.
- Revisa el diff completo, incluidos cambios preparados para commit. Descarta cambios ajenos, secretos y artefactos generados innecesarios. Verifica que el cambio no introduce riesgos de seguridad altos o críticos conocidos.

## Antes de mover a Completado

- Todos los criterios de aceptación, pruebas y build obligatorios están verificados sobre la versión entregada.
- La rama principal de trabajo y el respaldo están publicados y verificados. El PR existe si es exigido y la revisión, QA, merge o despliegue exigidos por el ticket o el repositorio están confirmados.
- Las subtareas necesarias están resueltas y no quedan acciones necesarias para entregar la solución.
- El comentario final con evidencia ya figura en Jira.

Si alguna condición sigue pendiente, usa el estado real de revisión, progreso o bloqueo según el flujo de Jira. Si la rama cambia después de verificarla, repite los controles afectados sobre el nuevo SHA antes de cerrar.
