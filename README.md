# ⚽ Discord Football Bot

Un bot de Discord completo con temática de fútbol que incluye sistema de tickets, niveles/XP, chat con IA, mensajes de bienvenida y más.

## 🎯 Características Principales

### 🎟️ Sistema de Tickets
- Creación de tickets con modal interactivo (botón de reacción)
- Canales privados por ticket
- Sistema de reclamación (claim) para admins
- Rating 1-5 estrellas al cerrar ticket
- Logging automático de tickets con estadísticas

### ⚽ Sistema de Niveles/XP con Temática de Fútbol
10 rangos progresivos desde Novato hasta Leyenda Viviente:
- 🟤 Novato (0 XP)
- 🟢 Aficionado (100 XP)
- 🔵 Hincha (250 XP)
- 🟡 Fanático (450 XP)
- 🔴 Ultra (700 XP)
- ⭐ Futbolero (1000 XP)
- 🏆 Campeón (1350 XP)
- 👑 Rey del Fútbol (1750 XP)
- 💎 Leyenda (2200 XP)
- 🌟 Leyenda Viviente (3000 XP)

**Gana XP por:**
- Usar `/hablar` (chat con IA): +50 XP
- Estar en canales de voz: +10 XP cada 5 minutos
- Crear tickets: +30 XP
- Reclamar tickets: +20 XP

### 💬 Chat con OpenAI
- Comando `/hablar` para conversar con la IA
- Powered by OpenAI GPT via Replit AI Integrations
- Cooldown de 5 segundos para evitar spam
- Respuestas naturales en español

### 👋 Mensajes de Bienvenida/Despedida
- Comando `/set-welcome` para configurar mensaje de bienvenida
- Comando `/set-goodbye` para configurar mensaje de despedida
- Embed con información del usuario automático

### 📊 Comandos Disponibles
- `/hablar` - Chat con IA
- `/perfil` - Ver tu rango y progreso
- `/tabla-clasificacion` - Top 10 usuarios
- `/set-welcome` - Configurar mensaje de bienvenida
- `/set-goodbye` - Configurar mensaje de despedida
- `/test-welcome` - Probar mensaje de bienvenida
- `/ticket-list` - Listar tickets abiertos
- `/ticket-close` - Cerrar un ticket
- `/setup-tickets` - Configurar canal de tickets
- `/setup-tickets-log` - Configurar canal de logs

## 🚀 Instalación

### Requisitos
- Node.js 18+
- Token de Discord Bot
- API Key de OpenAI (o usar Replit AI Integrations)

### Pasos

1. **Clonar el repositorio**
```bash
git clone https://github.com/tu-usuario/discord-football-bot.git
cd discord-football-bot
```

2. **Instalar dependencias**
```bash
npm install
```

3. **Configurar variables de entorno**
```bash
cp .env.example .env
```

Edita `.env` y completa:
- `DISCORD_TOKEN`: Token de tu bot (desde Discord Developer Portal)
- `CLIENT_ID`: ID de aplicación de tu bot
- `AI_INTEGRATIONS_OPENAI_API_KEY`: API Key de OpenAI (opcional si usas Replit)
- `AI_INTEGRATIONS_OPENAI_BASE_URL`: URL base de OpenAI API

4. **Registrar comandos**
```bash
npm run deploy
```

5. **Ejecutar el bot**
```bash
npm start
```

## 📋 Configuración de Discord

1. Ve a [Discord Developer Portal](https://discord.com/developers/applications)
2. Crea una nueva aplicación
3. Ve a "Bot" y crea un bot
4. Copia el token (será tu `DISCORD_TOKEN`)
5. Ve a "OAuth2" > "URL Generator"
   - Scopes: `bot`
   - Permissions: `Send Messages`, `Manage Channels`, `Manage Messages`, `Embed Links`, `Attach Files`, `Read Message History`, `Create Public Threads`, `Create Private Threads`, `Send Messages in Threads`
6. Usa la URL generada para invitar el bot a tu servidor

## 💾 Almacenamiento de Datos

El bot usa archivos JSON para almacenar datos (sin base de datos):
- `tickets-data.json` - Información de tickets
- `users-data.json` - Datos de usuarios (XP, nivel)
- `guild-config.json` - Configuración por servidor
- `transcripts/` - Transcripciones de tickets

**Estos archivos se crean automáticamente**, no hace falta incluirlos en git.

## 🤝 Contribuir

Las contribuciones son bienvenidas. Por favor:
1. Haz fork del proyecto
2. Crea una rama para tu feature (`git checkout -b feature/AmazingFeature`)
3. Commit tus cambios (`git commit -m 'Add some AmazingFeature'`)
4. Push a la rama (`git push origin feature/AmazingFeature`)
5. Abre un Pull Request

## 📝 Licencia

Este proyecto está bajo la licencia ISC.

## 📞 Soporte

Si tienes preguntas o problemas, abre un issue en el repositorio.

---

**Hecho con ❤️ para la comunidad de Discord**
