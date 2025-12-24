// index.js
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { Client, GatewayIntentBits, AttachmentBuilder, EmbedBuilder, Partials, Events, ChannelType, PermissionFlagsBits, ActionRowBuilder, ButtonBuilder, ButtonStyle, ModalBuilder, TextInputBuilder, TextInputStyle } = require('discord.js');
const OpenAI = require('openai');

// Inicializar OpenAI con Replit AI Integrations
const openai = new OpenAI.default({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

// Cooldown para limitar uso de IA
const cooldowns = new Map();
const COOLDOWN_TIME = 5000; // 5 segundos entre usos

// Tracking de usuarios en voz
const voiceUsers = new Map(); // userId -> { guildId, lastXPTime }
const VOICE_XP_INTERVAL = 5 * 60 * 1000; // 5 minutos
const VOICE_XP_AMOUNT = 10;

// Sistema de tickets
const TICKETS_FILE = './tickets-data.json';
let ticketsData = {};
if (fs.existsSync(TICKETS_FILE)) ticketsData = JSON.parse(fs.readFileSync(TICKETS_FILE));

function saveTickets() {
  fs.writeFileSync(TICKETS_FILE, JSON.stringify(ticketsData, null, 2));
}

// Sistema de niveles con temática de fútbol
const USERS_FILE = './users-data.json';
let usersData = {};
if (fs.existsSync(USERS_FILE)) usersData = JSON.parse(fs.readFileSync(USERS_FILE));

function saveUsers() {
  fs.writeFileSync(USERS_FILE, JSON.stringify(usersData, null, 2));
}

const LEVELS = [
  { level: 1, xpRequired: 0, rank: '⚽ Novato', emoji: '🟤' },
  { level: 2, xpRequired: 100, rank: '🟢 Aficionado', emoji: '🟢' },
  { level: 3, xpRequired: 250, rank: '🔵 Hincha', emoji: '🔵' },
  { level: 4, xpRequired: 450, rank: '🟡 Fanático', emoji: '🟡' },
  { level: 5, xpRequired: 700, rank: '🔴 Ultra', emoji: '🔴' },
  { level: 6, xpRequired: 1000, rank: '⭐ Futbolero', emoji: '⭐' },
  { level: 7, xpRequired: 1350, rank: '🏆 Campeón', emoji: '🏆' },
  { level: 8, xpRequired: 1750, rank: '👑 Rey del Fútbol', emoji: '👑' },
  { level: 9, xpRequired: 2200, rank: '💎 Leyenda', emoji: '💎' },
  { level: 10, xpRequired: 3000, rank: '🌟 Leyenda Viviente', emoji: '🌟' }
];

function getUserLevel(xp) {
  for (let i = LEVELS.length - 1; i >= 0; i--) {
    if (xp >= LEVELS[i].xpRequired) return LEVELS[i];
  }
  return LEVELS[0];
}

function getNextLevel(xp) {
  for (let i = 0; i < LEVELS.length; i++) {
    if (xp < LEVELS[i].xpRequired) return LEVELS[i];
  }
  return LEVELS[LEVELS.length - 1];
}

function addXP(userId, guildId, amount) {
  const key = `${guildId}_${userId}`;
  if (!usersData[key]) usersData[key] = { userId, guildId, xp: 0, lastActivity: new Date().toISOString() };
  usersData[key].xp += amount;
  usersData[key].lastActivity = new Date().toISOString();
  saveUsers();
  return usersData[key].xp;
}

function getNextTicketNumber(guildId) {
  if (!ticketsData[guildId]) ticketsData[guildId] = { count: 0, tickets: {} };
  ticketsData[guildId].count = (ticketsData[guildId].count || 0) + 1;
  return ticketsData[guildId].count;
}

function getTicketCategory(guild) {
  return guild.channels.cache.find(ch => ch.name === '📋-tickets' && ch.type === ChannelType.GuildCategory);
}

async function logTicketCreation(interaction, ticketNumber, reason) {
  const logChannel = guildConfig[interaction.guildId]?.ticketsLogChannel;
  if (!logChannel) return;
  
  const ch = interaction.guild.channels.cache.get(logChannel);
  if (!ch) return;

  const logEmbed = new EmbedBuilder()
    .setTitle(`📝 Nuevo Ticket Creado`)
    .setColor('#0ea5ff')
    .addFields(
      { name: 'Ticket #', value: `${ticketNumber}`, inline: true },
      { name: 'Usuario', value: `<@${interaction.user.id}>`, inline: true },
      { name: 'Razón', value: reason.substring(0, 1024), inline: false }
    )
    .setFooter({ text: `Creado` })
    .setTimestamp();

  await ch.send({ embeds: [logEmbed] }).catch(console.error);
}

async function logTicketClosure(guildId, ticketNumber, ticket, rating, closedByUser) {
  const logChannel = guildConfig[guildId]?.ticketsLogChannel;
  if (!logChannel) return;
  
  const guild = client.guilds.cache.get(guildId);
  if (!guild) return;
  
  const ch = guild.channels.cache.get(logChannel);
  if (!ch) return;

  const ratingStars = ['⭐', '⭐⭐', '⭐⭐⭐', '⭐⭐⭐⭐', '⭐⭐⭐⭐⭐'][rating - 1] || 'Sin calificar';
  const ratingText = ['Muy Malo', 'Malo', 'Normal', 'Bueno', 'Excelente'][rating - 1] || 'Sin calificar';

  const logEmbed = new EmbedBuilder()
    .setTitle(`✅ Ticket Cerrado`)
    .setColor('#10b981')
    .addFields(
      { name: 'Ticket #', value: `${ticketNumber}`, inline: true },
      { name: 'Usuario', value: `<@${ticket.userId}>`, inline: true },
      { name: 'Reclamado por', value: ticket.claimedBy ? `<@${ticket.claimedBy}>` : 'Nadie', inline: true },
      { name: 'Razón', value: ticket.reason.substring(0, 1024), inline: false },
      { name: 'Calificación', value: `${ratingStars} - ${ratingText}`, inline: true },
      { name: 'Cerrado por', value: `<@${closedByUser}>`, inline: true }
    )
    .setFooter({ text: 'Ticket finalizado' })
    .setTimestamp();

  await ch.send({ embeds: [logEmbed] }).catch(console.error);
}

async function createTicketFromButton(interaction, reason) {
  const ticketNumber = getNextTicketNumber(interaction.guildId);
  const ticketName = `ticket-${ticketNumber}`;

  try {
    let category = getTicketCategory(interaction.guild);
    if (!category) {
      category = await interaction.guild.channels.create({
        name: '📋-tickets',
        type: ChannelType.GuildCategory,
      });
    }

    const ticketChannel = await interaction.guild.channels.create({
      name: ticketName,
      type: ChannelType.GuildText,
      parent: category.id,
      permissionOverwrites: [
        { id: interaction.guild.id, deny: [PermissionFlagsBits.ViewChannel] },
        { id: interaction.user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory] },
        { id: client.user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ManageChannels] },
      ],
    });

    if (!ticketsData[interaction.guildId]) ticketsData[interaction.guildId] = { count: ticketNumber, tickets: {} };
    ticketsData[interaction.guildId].tickets[ticketNumber] = {
      userId: interaction.user.id,
      channelId: ticketChannel.id,
      reason: reason,
      createdAt: new Date().toISOString(),
      status: 'open',
      claimedBy: null
    };
    saveTickets();

    const ticketEmbed = new EmbedBuilder()
      .setTitle(`🎟️ Ticket #${ticketNumber}`)
      .setDescription(`**Razón:** ${reason}`)
      .setColor('#10b981')
      .addFields(
        { name: 'Usuario', value: `${interaction.user}`, inline: true },
        { name: 'Estado', value: 'Abierto ✅', inline: true },
        { name: 'Reclamado por', value: 'Nadie', inline: true }
      )
      .setFooter({ text: 'Los admins pueden reclamar este ticket' })
      .setTimestamp();

    const claimButton = new ActionRowBuilder()
      .addComponents(
        new ButtonBuilder()
          .setCustomId(`claim_ticket_${ticketNumber}`)
          .setLabel('Reclamar Ticket')
          .setStyle(ButtonStyle.Primary)
          .setEmoji('👆')
      );

    await ticketChannel.send({ embeds: [ticketEmbed], components: [claimButton] });

    // Registrar ticket en canal de log
    await logTicketCreation(interaction, ticketNumber, reason);

    // Agregar XP por crear ticket
    const totalXP = addXP(interaction.user.id, interaction.guildId, 30);
    const currentLevel = getUserLevel(totalXP);

    return { success: true, ticketNumber, channel: ticketChannel, xp: 30, totalXP, level: currentLevel };
  } catch (error) {
    console.error(error);
    return { success: false };
  }
}

let Canvas;
try {
  Canvas = require('canvas');
} catch (e) {
  console.warn('Canvas no disponible — se usará solo embed (sin imagen generada).');
  Canvas = null;
}

const TOKEN = process.env.DISCORD_TOKEN;
const GUILD = process.env.GUILD_ID || null;
const CONFIG_FILE = './guild-config.json';
let guildConfig = {};
if (fs.existsSync(CONFIG_FILE)) guildConfig = JSON.parse(fs.readFileSync(CONFIG_FILE));

function saveConfig() {
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(guildConfig, null, 2));
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.DirectMessages,
    GatewayIntentBits.GuildVoiceStates,
  ],
  partials: [Partials.Channel, Partials.Message]
});

// Helper: crear imagen de bienvenida con canvas (opcional)
async function makeWelcomeImage(member, text = '¡Bienvenido!') {
  if (!Canvas) return null;
  const width = 900, height = 320;
  const canvas = Canvas.createCanvas(width, height);
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, '#0f172a');
  grad.addColorStop(1, '#0ea5ff');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let i = 0; i < 30; i++) {
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, Math.random() * 40 + 10, 0, Math.PI * 2);
    ctx.fill();
  }

  const avatarURL = member.user.displayAvatarURL({ extension: 'png', size: 512 });
  const avatar = await Canvas.loadImage(avatarURL);
  const avatarX = 40, avatarY = 40, avatarSize = 240;

  ctx.beginPath();
  ctx.arc(avatarX + avatarSize / 2, avatarY + avatarSize / 2, avatarSize / 2, 0, Math.PI * 2);
  ctx.closePath();
  ctx.strokeStyle = 'rgba(255,255,255,0.15)';
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.clip();
  ctx.drawImage(avatar, avatarX, avatarY, avatarSize, avatarSize);
  ctx.restore?.();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 42px Sans';
  ctx.fillText(text, 320, 120);

  ctx.font = '36px Sans';
  ctx.fillStyle = '#e2e8f0';
  const nameLine = `${member.user.username}#${member.user.discriminator}`;
  ctx.fillText(nameLine, 320, 170);

  ctx.font = '24px Sans';
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  const guildName = member.guild.name;
  const memberCount = `Miembro #${member.guild.memberCount}`;
  ctx.fillText(guildName, 320, 210);
  ctx.fillText(memberCount, 320, 245);

  return canvas.toBuffer();
}

// Función para crear embed "chido"
function niceEmbed(title, desc, member, guild) {
  const embed = new EmbedBuilder()
    .setTitle(title)
    .setDescription(desc)
    .setColor('#60a5fa')
    .setThumbnail(member.user.displayAvatarURL())
    .setFooter({ text: `¡Bienvenido a ${guild.name}!` })
    .setTimestamp();
  return embed;
}

/* ---------- Eventos: ready ---------- */
client.once(Events.ClientReady, async () => {
  console.log(`\n✅ Bot listo: ${client.user.tag}\n`);
  
  // Verificar comandos registrados
  try {
    const { REST, Routes } = require('discord.js');
    const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN);
    const commands = await rest.get(Routes.applicationCommands(process.env.CLIENT_ID));
    
    console.log(`📋 Comandos registrados: ${commands.length}`);
    commands.forEach((cmd, i) => {
      console.log(`   ${i + 1}. /${cmd.name}`);
    });
    console.log('');
  } catch (err) {
    console.error('Error verificando comandos:', err.message);
  }

  // Iniciar loop de XP por voz
  setInterval(() => {
    voiceUsers.forEach((data, userId) => {
      const now = Date.now();
      if (now - data.lastXPTime >= VOICE_XP_INTERVAL) {
        const totalXP = addXP(userId, data.guildId, VOICE_XP_AMOUNT);
        data.lastXPTime = now;
        // No notificamos en voz para no spammear
      }
    });
  }, 30000); // Verificar cada 30 segundos
});

/* ---------- Eventos: cambios de voz ---------- */
client.on(Events.VoiceStateUpdate, (oldState, newState) => {
  const userId = newState.id;
  const guildId = newState.guild.id;
  const key = userId;

  // Entró a un canal de voz
  if (newState.channel && !oldState.channel) {
    voiceUsers.set(key, {
      guildId,
      lastXPTime: Date.now()
    });
  }
  // Salió de un canal de voz
  else if (!newState.channel && oldState.channel) {
    voiceUsers.delete(key);
  }
});

/* ---------- Manejo de botones e interacciones ---------- */
client.on(Events.InteractionCreate, async interaction => {
  // Manejar botones
  if (interaction.isButton()) {
    // Botón: Crear ticket desde el mensaje
    if (interaction.customId === 'create_ticket_button') {
      const modal = new ModalBuilder()
        .setCustomId('ticket_modal')
        .setTitle('Crear un Ticket');

      const reasonInput = new TextInputBuilder()
        .setCustomId('ticket_reason')
        .setLabel('¿Cuál es el problema?')
        .setStyle(TextInputStyle.Paragraph)
        .setRequired(true)
        .setMinLength(10)
        .setMaxLength(500);

      const actionRow = new ActionRowBuilder().addComponents(reasonInput);
      modal.addComponents(actionRow);

      return interaction.showModal(modal);
    }

    // Botón: Reclamar ticket
    if (interaction.customId.startsWith('claim_ticket_')) {
      const ticketNumber = interaction.customId.split('_')[2];
      const ticketData = ticketsData[interaction.guildId]?.tickets?.[ticketNumber];

      if (!ticketData) return interaction.reply({ content: '❌ Ticket no encontrado', ephemeral: true });

      // Verificar si es admin
      if (!interaction.member.permissions.has(PermissionFlagsBits.ManageMessages)) {
        return interaction.reply({ content: '❌ Solo admins pueden reclamar tickets', ephemeral: true });
      }

      // Si ya está reclamado
      if (ticketData.claimedBy) {
        return interaction.reply({ content: `❌ Este ticket ya fue reclamado por <@${ticketData.claimedBy}>`, ephemeral: true });
      }

      // Reclamar ticket
      ticketData.claimedBy = interaction.user.id;
      ticketData.claimedAt = new Date().toISOString();
      saveTickets();

      // Agregar XP por reclamar ticket
      const totalXP = addXP(interaction.user.id, interaction.guildId, 20);
      const currentLevel = getUserLevel(totalXP);

      // Agregar permisos al admin
      await interaction.channel.permissionOverwrites.edit(interaction.user.id, {
        ViewChannel: true,
        SendMessages: true,
        ReadMessageHistory: true,
      });

      const claimEmbed = new EmbedBuilder()
        .setTitle('✅ Ticket Reclamado')
        .setDescription(`${interaction.user} ha reclamado este ticket\n📊 +20 XP (Total: ${totalXP} XP) | ${currentLevel.emoji} ${currentLevel.rank}`)
        .setColor('#8b5cf6')
        .setTimestamp();

      await interaction.reply({ embeds: [claimEmbed] });

      // Actualizar embed original
      const messages = await interaction.channel.messages.fetch({ limit: 5 });
      const botMessage = messages.find(m => m.author.id === client.user.id && m.embeds[0]?.title?.includes('Ticket'));

      if (botMessage) {
        const updatedEmbed = EmbedBuilder.from(botMessage.embeds[0])
          .setFields(
            { name: 'Usuario', value: `<@${ticketData.userId}>`, inline: true },
            { name: 'Estado', value: 'Reclamado ✅', inline: true },
            { name: 'Reclamado por', value: `<@${interaction.user.id}>`, inline: true }
          );

        await botMessage.edit({ embeds: [updatedEmbed], components: [] });
      }
    }

    // Botones de calificación
    if (interaction.customId.startsWith('rate_ticket_')) {
      const [_, __, ticketNumber, rating] = interaction.customId.split('_');
      const ticketData = ticketsData[interaction.guildId]?.tickets?.[ticketNumber];

      if (!ticketData) return interaction.reply({ content: '❌ Ticket no encontrado', ephemeral: true });

      // Guardar calificación
      ticketData.rating = parseInt(rating);
      ticketData.ratedAt = new Date().toISOString();
      ticketData.status = 'closed';
      ticketData.closedAt = new Date().toISOString();
      saveTickets();

      // Registrar en log
      await logTicketClosure(interaction.guildId, ticketNumber, ticketData, parseInt(rating), interaction.user.id);

      const ratingStars = ['⭐', '⭐⭐', '⭐⭐⭐', '⭐⭐⭐⭐', '⭐⭐⭐⭐⭐'][rating - 1];
      const ratingText = ['Muy Malo', 'Malo', 'Normal', 'Bueno', 'Excelente'][rating - 1];

      const ratingEmbed = new EmbedBuilder()
        .setTitle('✅ Ticket Cerrado')
        .setDescription(`Gracias por tu calificación`)
        .setColor('#10b981')
        .addFields(
          { name: 'Calificación', value: `${ratingStars} - ${ratingText}`, inline: false }
        )
        .setFooter({ text: 'El canal será eliminado en 10 segundos...' })
        .setTimestamp();

      await interaction.reply({ embeds: [ratingEmbed] });

      // Eliminar canal después de 10 segundos
      setTimeout(() => {
        interaction.channel.delete().catch(console.error);
      }, 10000);
    }
  }

  // Modal submit
  if (interaction.isModalSubmit()) {
    if (interaction.customId === 'ticket_modal') {
      const reason = interaction.fields.getTextInputValue('ticket_reason');

      await interaction.deferReply({ ephemeral: true });

      const result = await createTicketFromButton(interaction, reason);

      if (result.success) {
        return interaction.editReply({
          content: `✅ Ticket #${result.ticketNumber} creado exitosamente: ${result.channel}\n📊 +30 XP (Total: ${result.totalXP} XP) | ${result.level.emoji} ${result.level.rank}`
        });
      } else {
        return interaction.editReply({ content: '❌ Error al crear el ticket' });
      }
    }
  }

  if (!interaction.isChatInputCommand()) return;

  const { commandName } = interaction;

  if (commandName === 'set-welcome') {
    const ch = interaction.options.getChannel('canal');
    guildConfig[interaction.guildId] = guildConfig[interaction.guildId] || {};
    guildConfig[interaction.guildId].welcomeChannel = ch.id;
    saveConfig();
    return interaction.reply({ content: `Canal de bienvenida configurado: ${ch}`, ephemeral: true });
  }

  if (commandName === 'set-goodbye') {
    const ch = interaction.options.getChannel('canal');
    guildConfig[interaction.guildId] = guildConfig[interaction.guildId] || {};
    guildConfig[interaction.guildId].goodbyeChannel = ch.id;
    saveConfig();
    return interaction.reply({ content: `Canal de despedida configurado: ${ch}`, ephemeral: true });
  }

  if (commandName === 'test-welcome') {
    const cfg = guildConfig[interaction.guildId];
    if (!cfg || !cfg.welcomeChannel) return interaction.reply({ content: 'No hay canal de bienvenida configurado.', ephemeral: true });
    const ch = interaction.guild.channels.cache.get(cfg.welcomeChannel);
    if (!ch) return interaction.reply({ content: 'Canal configurado no encontrado.', ephemeral: true });

    const buffer = await makeWelcomeImage(interaction.member, '¡Bienvenido de prueba!');
    const embed = niceEmbed('¡Bienvenido!', `Hola ${interaction.user}, prueba de mensaje de bienvenida.`, interaction.member, interaction.guild);

    if (buffer) {
      const attachment = new AttachmentBuilder(buffer, { name: 'welcome.png' });
      await ch.send({ embeds: [embed], files: [attachment] });
    } else {
      await ch.send({ embeds: [embed] });
    }

    return interaction.reply({ content: 'Mensaje de prueba enviado.', ephemeral: true });
  }

  if (commandName === 'hablar') {
    const lastUsed = cooldowns.get(interaction.user.id);
    if (lastUsed && Date.now() - lastUsed < COOLDOWN_TIME) {
      const wait = Math.ceil((COOLDOWN_TIME - (Date.now() - lastUsed)) / 1000);
      return interaction.reply({
        content: `⏳ Espera ${wait}s antes de volver a usar la IA`,
        ephemeral: true
      });
    }

    cooldowns.set(interaction.user.id, Date.now());

    const userMessage = interaction.options.getString('mensaje');

    await interaction.deferReply();

    try {
      const completion = await openai.chat.completions.create({
        model: "gpt-5.1",
        messages: [
          {
            role: "system",
            content: "Eres un bot de Discord amigable, respuestas cortas y claras."
          },
          {
            role: "user",
            content: userMessage
          }
        ],
        max_completion_tokens: 200
      });

      const reply = completion.choices[0].message.content;

      // Agregar XP por usar la IA
      const totalXP = addXP(interaction.user.id, interaction.guildId, 50);
      const currentLevel = getUserLevel(totalXP);

      await interaction.editReply({
        content: reply + `\n\n💬 +50 XP (Total: ${totalXP} XP) | ${currentLevel.emoji} ${currentLevel.rank} (Mensaje)`
      });

    } catch (error) {
      console.error(error);
      await interaction.editReply("❌ Error al generar respuesta");
    }
  }


  if (commandName === 'ticket-close') {
    const ticketData = Object.entries(ticketsData[interaction.guildId]?.tickets || {}).find(
      ([_, data]) => data.channelId === interaction.channelId
    );

    if (!ticketData) {
      return interaction.reply({ content: '❌ Este no es un canal de ticket', ephemeral: true });
    }

    const [ticketNumber, ticket] = ticketData;

    try {
      // Crear transcript básico
      const messages = await interaction.channel.messages.fetch({ limit: 100 });
      const transcript = messages.reverse().map(m => `[${m.createdAt.toLocaleString()}] ${m.author.tag}: ${m.content}`).join('\n');

      // Guardar transcript
      const transcriptFile = `./transcripts/ticket-${ticketNumber}.txt`;
      if (!fs.existsSync('./transcripts')) fs.mkdirSync('./transcripts');
      fs.writeFileSync(transcriptFile, transcript);

      // Pedir calificación
      const ratingEmbed = new EmbedBuilder()
        .setTitle('⭐ Califica tu Experiencia')
        .setDescription(`¿Cómo fue tu experiencia con nuestro equipo de soporte?`)
        .setColor('#f59e0b')
        .addFields(
          { name: '1 - Muy Malo', value: 'Muy insatisfecho', inline: false },
          { name: '2 - Malo', value: 'Insatisfecho', inline: false },
          { name: '3 - Normal', value: 'Neutral', inline: false },
          { name: '4 - Bueno', value: 'Satisfecho', inline: false },
          { name: '5 - Excelente', value: 'Muy satisfecho', inline: false }
        )
        .setFooter({ text: 'Por favor, elige una calificación' })
        .setTimestamp();

      const ratingButtons = new ActionRowBuilder()
        .addComponents(
          new ButtonBuilder()
            .setCustomId(`rate_ticket_${ticketNumber}_1`)
            .setLabel('⭐')
            .setStyle(ButtonStyle.Danger),
          new ButtonBuilder()
            .setCustomId(`rate_ticket_${ticketNumber}_2`)
            .setLabel('⭐⭐')
            .setStyle(ButtonStyle.Secondary),
          new ButtonBuilder()
            .setCustomId(`rate_ticket_${ticketNumber}_3`)
            .setLabel('⭐⭐⭐')
            .setStyle(ButtonStyle.Primary),
          new ButtonBuilder()
            .setCustomId(`rate_ticket_${ticketNumber}_4`)
            .setLabel('⭐⭐⭐⭐')
            .setStyle(ButtonStyle.Success),
          new ButtonBuilder()
            .setCustomId(`rate_ticket_${ticketNumber}_5`)
            .setLabel('⭐⭐⭐⭐⭐')
            .setStyle(ButtonStyle.Success)
        );

      await interaction.reply({ embeds: [ratingEmbed], components: [ratingButtons] });

    } catch (error) {
      console.error(error);
      return interaction.reply({ content: '❌ Error al cerrar el ticket', ephemeral: true });
    }
  }

  if (commandName === 'ticket-list') {
    const tickets = ticketsData[interaction.guildId]?.tickets || {};
    const ticketList = Object.entries(tickets)
      .map(([num, data]) => {
        const status = data.status === 'closed' ? '✅ Cerrado' : '🔓 Abierto';
        const rating = data.rating ? ` - ⭐${'⭐'.repeat(data.rating - 1)}` : '';
        const claimed = data.claimedBy ? ` - <@${data.claimedBy}>` : '';
        return `**#${num}** - ${data.reason.substring(0, 50)}... (${status})${rating}${claimed}`;
      })
      .join('\n') || 'No hay tickets';

    const listEmbed = new EmbedBuilder()
      .setTitle('📋 Lista de Tickets')
      .setDescription(ticketList)
      .setColor('#3b82f6')
      .setTimestamp();

    return interaction.reply({ embeds: [listEmbed], ephemeral: true });
  }

  if (commandName === 'setup-tickets') {
    const channel = interaction.options.getChannel('canal');

    const setupEmbed = new EmbedBuilder()
      .setTitle('🎟️ Sistema de Tickets')
      .setDescription('Haz clic en el botón de abajo para crear un nuevo ticket de soporte. Nuestro equipo responderá lo antes posible.')
      .setColor('#0ea5ff')
      .addFields(
        { name: '¿Qué es un ticket?', value: 'Un canal privado donde puedes comunicarte con nuestro equipo de soporte de forma segura.' },
        { name: '⏱️ Tiempo de respuesta', value: 'Nuestro equipo responde en menos de 24 horas.' }
      )
      .setFooter({ text: 'Sistema de soporte automático' })
      .setTimestamp();

    const createButton = new ActionRowBuilder()
      .addComponents(
        new ButtonBuilder()
          .setCustomId('create_ticket_button')
          .setLabel('Crear Ticket')
          .setStyle(ButtonStyle.Success)
          .setEmoji('📝')
      );

    try {
      await channel.send({ embeds: [setupEmbed], components: [createButton] });
      return interaction.reply({
        content: `✅ Mensaje de tickets configurado en ${channel}`,
        ephemeral: true
      });
    } catch (error) {
      console.error(error);
      return interaction.reply({ content: '❌ Error al configurar el canal de tickets', ephemeral: true });
    }
  }

  if (commandName === 'setup-tickets-log') {
    const channel = interaction.options.getChannel('canal');
    guildConfig[interaction.guildId] = guildConfig[interaction.guildId] || {};
    guildConfig[interaction.guildId].ticketsLogChannel = channel.id;
    saveConfig();

    const testEmbed = new EmbedBuilder()
      .setTitle('✅ Canal de Log de Tickets Configurado')
      .setDescription(`Aquí se registrarán todos los tickets creados`)
      .setColor('#10b981')
      .setTimestamp();

    await channel.send({ embeds: [testEmbed] });

    return interaction.reply({
      content: `✅ Canal de log de tickets configurado en ${channel}`,
      ephemeral: true
    });
  }

  if (commandName === 'perfil') {
    const userId = interaction.user.id;
    const guildId = interaction.guildId;
    const key = `${guildId}_${userId}`;
    const userData = usersData[key] || { xp: 0 };
    const currentLevel = getUserLevel(userData.xp);
    const nextLevel = getNextLevel(userData.xp);
    
    const xpToNext = nextLevel.xpRequired - userData.xp;
    const progressPercent = ((userData.xp - currentLevel.xpRequired) / (nextLevel.xpRequired - currentLevel.xpRequired)) * 100;

    const profileEmbed = new EmbedBuilder()
      .setTitle(`${currentLevel.emoji} Perfil de ${interaction.user.username}`)
      .setColor('#0ea5ff')
      .setThumbnail(interaction.user.displayAvatarURL())
      .addFields(
        { name: 'Rango Actual', value: `${currentLevel.rank}`, inline: true },
        { name: 'Nivel', value: `${currentLevel.level}/10`, inline: true },
        { name: 'XP', value: `${userData.xp}`, inline: true },
        { name: 'Próximo Rango', value: `${nextLevel.rank}`, inline: true },
        { name: 'XP Necesario', value: `${xpToNext} XP`, inline: true },
        { name: 'Progreso', value: `${'▓'.repeat(Math.floor(progressPercent / 10))}${'░'.repeat(10 - Math.floor(progressPercent / 10))} ${Math.round(progressPercent)}%`, inline: false }
      )
      .setFooter({ text: 'Gana XP usando /hablar, creando tickets y reclamándolos' })
      .setTimestamp();

    return interaction.reply({ embeds: [profileEmbed], ephemeral: true });
  }

  if (commandName === 'tabla-clasificacion') {
    const guildId = interaction.guildId;
    const guildUsers = Object.values(usersData).filter(u => u.guildId === guildId);
    const sorted = guildUsers.sort((a, b) => b.xp - a.xp).slice(0, 10);

    const ranking = sorted.map((user, idx) => {
      const level = getUserLevel(user.xp);
      const medal = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣', '🔟'][idx];
      return `${medal} <@${user.userId}> - ${level.emoji} ${level.rank} (${user.xp} XP)`;
    }).join('\n') || 'No hay datos aún';

    const rankingEmbed = new EmbedBuilder()
      .setTitle('🏆 Tabla de Clasificación')
      .setDescription(ranking)
      .setColor('#f59e0b')
      .setFooter({ text: 'Top 10 futboleros del servidor' })
      .setTimestamp();

    return interaction.reply({ embeds: [rankingEmbed], ephemeral: true });
  }
});

/* ---------- Bienvenida real ---------- */
client.on('guildMemberAdd', async member => {
  const cfg = guildConfig[member.guild.id];
  if (!cfg || !cfg.welcomeChannel) return;
  const ch = member.guild.channels.cache.get(cfg.welcomeChannel);
  if (!ch) return;

  const buffer = await makeWelcomeImage(member, '¡Bienvenido!');
  const embed = niceEmbed('¡Nuevo miembro!', `Bienvenido ${member.toString()} — pásala bien.`, member, member.guild);

  if (buffer) {
    const attachment = new AttachmentBuilder(buffer, { name: 'welcome.png' });
    await ch.send({ content: `${member}`, embeds: [embed], files: [attachment] }).catch(console.error);
  } else {
    await ch.send({ content: `${member}`, embeds: [embed] }).catch(console.error);
  }
});

/* ---------- Despedida ---------- */
client.on('guildMemberRemove', async member => {
  const cfg = guildConfig[member.guild.id];
  if (!cfg || !cfg.goodbyeChannel) return;
  const ch = member.guild.channels.cache.get(cfg.goodbyeChannel);
  if (!ch) return;

  const embed = new EmbedBuilder()
    .setTitle('Se fue un miembro')
    .setDescription(`${member.user.tag} nos dijo adiós. ¡Buena suerte!`)
    .setColor('#f87171')
    .setThumbnail(member.user.displayAvatarURL())
    .setTimestamp();

  await ch.send({ embeds: [embed] }).catch(console.error);
});

/* ---------- Login ---------- */
client.login(TOKEN);
