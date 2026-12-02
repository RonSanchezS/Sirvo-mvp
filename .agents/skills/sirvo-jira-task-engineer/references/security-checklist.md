# Revisión defensiva del cambio

Revisa el diff y los caminos afectados. Prioriza hallazgos por impacto y probabilidad. Registra los riesgos aplicables, cómo se verificaron y qué queda pendiente.

- Entradas y salidas. Valida tipos, tamaños y formatos en las fronteras de confianza. Comprueba parametrización de SQL/NoSQL y límites al ejecutar comandos o renderizar plantillas. Revisa XSS, CSRF, SSRF, redirecciones y rutas o cargas de archivos cuando el cambio toque esas superficies.
- Identidad y permisos. Verifica autenticación, autorización por recurso, segregación de usuarios y mínimos privilegios. Usa pruebas negativas funcionales sobre código propio con datos sintéticos, análisis estático y revisión de controles. Mantén el trabajo en el ámbito defensivo, sin exploits, pruebas de intrusión ni reproducción operativa de vulnerabilidades.
- Datos y configuración. Revisa exposición de credenciales, datos personales y trazas en respuestas, archivos, diffs, registros y comentarios. Usa el mecanismo seguro de secretos del entorno. Revisa configuración, dependencias introducidas o alteradas y sus avisos mediante las herramientas disponibles.
- Consistencia y operación. Comprueba errores, concurrencia, idempotencia, transacciones e integridad según el impacto. Evalúa compatibilidad, migraciones, reversión, límites de CPU, memoria, red y base de datos, y observabilidad sin datos sensibles.
- Corrige los hallazgos pertinentes al cambio. Si el diff introduce un riesgo alto o crítico conocido, deja el ticket abierto. Si aparece un riesgo preexistente fuera del alcance, documéntalo de forma proporcionada sin ampliar el trabajo por cuenta propia.
