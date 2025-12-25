# 📖 Guía Detallada de Setup

## 1. Crear la Aplicación en Discord Developer Portal

### Paso 1.1: Crear Aplicación
1. Ve a https://discord.com/developers/applications
2. Click en "New Application"
3. Dale un nombre (ej: "Football Bot")
4. Acepta los términos y crea

### Paso 1.2: Crear Bot
1. En el menú izquierdo, ve a "Bot"
2. Click en "Add Bot"
3. Verás tu Bot creado

### Paso 1.3: Obtener Token
1. En la sección "TOKEN", click en "Copy"
2. **IMPORTANTE**: No compartas este token nunca
3. Pega el token en tu `.env` como `DISCORD_TOKEN`

### Paso 1.4: Obtener CLIENT_ID
1. Ve a "General Information"
2. Copia el "APPLICATION ID"
3. Pega en `.env` como `CLIENT_ID`

### Paso 1.5: Configurar Intents
1. En la página del Bot, encuentra "GATEWAY INTENTS"
2. Activa:
   - ✅ Message Content Intent
   - ✅ Server Members Intent
3. Guarda los cambios

## 2. Invitar el Bot a tu Servidor

### Paso 2.1: Generar URL de Invitación
1. Ve a "OAuth2" > "URL Generator"
2. En "SCOPES", selecciona: `bot`
3. En "PERMISSIONS", selecciona:
   - ✅ Send Messages
   - ✅ Create Public Threads
   - ✅ Create Private Threads
   - ✅ Send Messages in Threads
   - ✅ Manage Messages
   - ✅ Manage Channels
   - ✅ Embed Links
   - ✅ Attach Files
   - ✅ Read Message History

### Paso 2.2: Invitar
1. Copia la URL generada (al final de la página)
2. Abre la URL en tu navegador
3. Selecciona el servidor donde quieres agregar el bot
4. Autoriza los permisos

## 3. Configurar el Archivo .env

```bash
cp .env.example .env
```

Abre `.env` y configura:

```
# Tu token de Discord Bot (desde Developer Portal)
DISCORD_TOKEN=tu_token_aqui_no_compartas

# Tu CLIENT_ID (Application ID desde General Information)
CLIENT_ID=tu_client_id_aqui

# OpenAI API Key (si no usas Replit AI Integrations)
# Obtener en: https://platform.openai.com/api-keys
AI_INTEGRATIONS_OPENAI_API_KEY=sk-...

# URL de OpenAI API (por defecto)
AI_INTEGRATIONS_OPENAI_BASE_URL=https://api.openai.com/v1

# Opcional: Si quieres registrar comandos solo en un servidor específico
# (dejar vacío para registrar globalmente)
# GUILD_ID=tu_guild_id
```

## 4. Instalar Dependencias

```bash
npm install
```

## 5. Registrar Comandos

```bash
npm run deploy
```

Deberías ver:
```
Registrando comandos (global)...
Comandos registrados.
```

## 6. Ejecutar el Bot

```bash
npm start
```

Deberías ver:
```
✅ Bot listo: NombreDelBot#0000
📋 Comandos registrados: 10
```

Si ves esto, ¡tu bot está funcionando! 🎉

## 7. Configurar Canales (Opcional)

### Configurar Canal de Tickets
1. En tu servidor Discord, crea un canal llamado `#tickets`
2. Usa: `/setup-tickets` en el canal
3. Se configurará automáticamente

### Configurar Canal de Logs
1. Crea un canal llamado `#ticket-logs` (o el que prefieras)
2. Usa: `/setup-tickets-log` en el canal
3. Los tickets se registrarán allí

### Configurar Mensajes de Bienvenida
1. Usa: `/set-welcome #bienvenido Mensaje aquí`
2. Todos los nuevos usuarios recibirán el mensaje

## 🐛 Troubleshooting

### El bot no responde a comandos
- Verifica que el bot tenga permisos en el servidor
- Asegúrate de que el token en `.env` es correcto
- Reinicia el bot

### Error: "Cannot find module discord.js"
```bash
npm install
```

### Error de API de OpenAI
- Verifica que tu API Key es válida
- Verifica que tienes créditos disponibles
- Si usas Replit AI, verifica que está configurado

### El bot sale del servidor
- Verifica que los permisos están correctamente configurados
- Vuelve a invitar el bot

## 📚 Recursos Útiles

- [Discord.js Documentation](https://discord.js.org/)
- [Discord Developer Portal](https://discord.com/developers/applications)
- [OpenAI API Documentation](https://platform.openai.com/docs)

## ✅ Checklist de Setup

- [ ] Creaste la aplicación en Discord Developer Portal
- [ ] Copiaste el TOKEN y CLIENT_ID
- [ ] Invitaste el bot a tu servidor
- [ ] Creaste el archivo `.env` con las variables correctas
- [ ] Ejecutaste `npm install`
- [ ] Ejecutaste `npm run deploy`
- [ ] Ejecutaste `npm start`
- [ ] El bot aparece como "Online" en tu servidor
- [ ] Puedes usar `/hablar` para chatear con la IA

¡Si todo está en verde, estás listo para usar el bot! 🚀
