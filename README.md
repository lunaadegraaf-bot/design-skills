# Design skills

Drie Claude Code-skills voor UI/UX- en frontend-werk:

- `ui-ux-pro-max`: van nextlevelbuilder/ui-ux-pro-max-skill
- `impeccable`: van pbakaus/impeccable
- `frontend-design`: van anthropics/skills

Selecteer deze repo/folder bij het starten van een nieuwe Claude Code-sessie; de skills in `.claude/skills/` worden dan automatisch geladen.

## MCP-servers

`.mcp.json` start twee MCP-servers zodra je deze repo opent in Claude Code:

- `magicuidesign-mcp`: Magic UI-componenten zoeken en ophalen
- `shadcn`: de shadcn-MCP, met de registries `@magicui` en `@react-bits` uit `components.json`

Claude Code vraagt bij de eerste keer of je deze servers vertrouwt; kies "Use this and all future MCP servers".
Cloud-sessies hebben netwerktoegang nodig tot `magicui.design` en `reactbits.dev`.
