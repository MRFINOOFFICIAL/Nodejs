// deploy-commands.js
require('dotenv').config();
const { REST, Routes } = require('discord.js');

const commands = [
  {
    name: 'set-welcome',
    description: 'Configura el canal de bienvenida',
    options: [{ name: 'canal', type: 7, description: 'Selecciona el canal', required: true }]
  },
  {
    name: 'set-goodbye',
    description: 'Configura el canal de despedida',
    options: [{ name: 'canal', type: 7, description: 'Selecciona el canal', required: true }]
  },
  {
    name: 'test-welcome',
    description: 'Envía un ejemplo de bienvenida al canal configurado'
  },
  {
    name: 'hablar',
    description: 'Habla con la IA',
    options: [
      {
        name: 'mensaje',
        description: 'Lo que le quieres decir a la IA',
        type: 3,
        required: true
      }
    ]
  },
  {
    name: 'ticket-close',
    description: 'Cierra un ticket (solo en canal de ticket)'
  },
  {
    name: 'ticket-list',
    description: 'Lista todos los tickets del servidor'
  },
  {
    name: 'setup-tickets',
    description: 'Configura el canal de tickets con botones',
    options: [{ name: 'canal', type: 7, description: 'Selecciona el canal', required: true }]
  },
  {
    name: 'setup-tickets-log',
    description: 'Configura el canal para registrar tickets creados',
    options: [{ name: 'canal', type: 7, description: 'Selecciona el canal de log', required: true }]
  },
  {
    name: 'perfil',
    description: 'Ver tu perfil de nivel y XP'
  },
  {
    name: 'tabla-clasificacion',
    description: 'Ver la tabla de clasificación del servidor'
  }
];

const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN);

(async () => {
  try {
    console.log('Registrando comandos (global)...');
    await rest.put(
      Routes.applicationCommands(process.env.CLIENT_ID),
      { body: commands }
    );
    console.log('Comandos registrados.');
  } catch (err) {
    console.error(err);
  }
})();
