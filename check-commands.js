require('dotenv').config();
const { REST, Routes } = require('discord.js');

const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN);

(async () => {
  try {
    console.log('\n📋 Verificando comandos registrados...\n');
    
    const commands = await rest.get(Routes.applicationCommands(process.env.CLIENT_ID));
    
    if (commands.length === 0) {
      console.log('❌ NO HAY COMANDOS REGISTRADOS');
      console.log('\nIntenta ejecutar: node deploy-commands.js\n');
    } else {
      console.log(`✅ ENCONTRADOS ${commands.length} COMANDOS:\n`);
      commands.forEach((cmd, i) => {
        console.log(`${i + 1}. /${cmd.name} - ${cmd.description}`);
      });
      console.log('\n');
    }
  } catch (err) {
    console.error('❌ Error al verificar comandos:', err.message);
  }
})();
