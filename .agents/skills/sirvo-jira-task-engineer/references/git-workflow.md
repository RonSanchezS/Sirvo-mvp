# Flujo de GitHub y respaldo

- Principal: <https://github.com/RonSanchezS/Sirvo-mvp>.
- Respaldo: <https://github.com/chrismm010/Sirvo-Christopher-Backup-1-.git>.

Verifica identidad y permisos de los destinos mediante conectores autenticados o Git y CLI con credenciales seguras del entorno. Confirma que el respaldo puede recibir el contenido respetando las restricciones de acceso del principal. Si detectas una incompatibilidad de visibilidad o permisos, suspende la publicación en el respaldo y reporta la causa.

1. Siempre, antes de cualquier cambio, clona o actualiza el principal: `git fetch origin --prune` y, en el checkout de `main`, `git pull --ff-only`. Si `main` local tiene cambios propios o no avanza en fast-forward, no lo fuerces: detente e informa. Revisa `AGENTS.md`, documentación, estructura, comandos de prueba, protecciones, rama base y estado de Git.
   - Crea un worktree para el ticket desde la base recién actualizada: `git worktree add ../sirvo-SCRUM-123 -b feature/SCRUM-123-descripcion origin/main` (o `fix/...`). Trabaja ahí; el checkout principal queda intacto.
   - Si reanudas una rama existente del ticket, verifica que corresponde a esta ejecución, ábrela en un worktree e intégrale `origin/main` actualizado antes de seguir.
   - Los subagentes que escriban código usan cada uno un worktree propio (`../sirvo-SCRUM-123-<parte>`) con una rama derivada de la del ticket; nunca dos en los mismos archivos. Integra sus ramas en la del ticket antes de publicar.
   - Al terminar y publicar, elimina los worktrees de la ejecución (`git worktree remove`) salvo que quede trabajo sin publicar.
2. Revisa el diff completo y el contenido preparado para commit. Incluye únicamente los cambios del ticket y crea commits descriptivos con su clave. Registra el SHA validado.
3. Publica explícitamente la rama de trabajo en el principal. Crea o actualiza un PR con referencia al ticket, criterios, pruebas y riesgos cuando haya permiso y herramienta. Verifica que los checks requeridos corresponden al SHA publicado. Respeta las protecciones de ramas. El merge y los despliegues a producción requieren autorización explícita.
4. Publica una rama identificable del ticket en el respaldo, preferentemente con el mismo SHA. Verifica su referencia remota. Si se requiere una rama equivalente, comprueba que el árbol de archivos es idéntico al validado y registra ambos SHA. Si el destino existente ha divergido, utiliza una rama nueva autorizada cuando preserve la trazabilidad. Si no hay una salida segura, informa del bloqueo.
5. Usa refspecs dirigidos a la rama del ticket. Evita escribir en ramas base, hacer force-push, sincronizar con `--mirror` o eliminar ramas remotas sin autorización. Si falla uno de los dos destinos, conserva lo publicado, documenta qué falta y deja el ticket abierto.
