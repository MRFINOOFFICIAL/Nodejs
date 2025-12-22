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
    name: 'ticket-open',
    description: 'Abre un nuevo ticket de soporte',
    options: [
      {
        name: 'razon',
        description: 'Razón del ticket',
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
  }
];

const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN);

(async () => {
  try {
    console.log('Registrando comandos (guild)...');
    await rest.put(
      Routes.applicationGuildCommands(process.env.CLIENT_ID, process.env.GUILD_ID),
      { body: commands }
    );
    console.log('Comandos registrados.');
  } catch (err) {
    console.error(err);
  }
})();
