// index.js
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { Client, GatewayIntentBits, AttachmentBuilder, EmbedBuilder, Partials, Events, ChannelType, PermissionFlagsBits } = require('discord.js');
const OpenAI = require('openai');

// Inicializar OpenAI con Replit AI Integrations
const openai = new OpenAI.default({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

// Cooldown para limitar uso de IA
const cooldowns = new Map();
const COOLDOWN_TIME = 5000; // 5 segundos entre usos

// Sistema de tickets
const TICKETS_FILE = './tickets-data.json';
let ticketsData = {};
if (fs.existsSync(TICKETS_FILE)) ticketsData = JSON.parse(fs.readFileSync(TICKETS_FILE));

function saveTickets() {
  fs.writeFileSync(TICKETS_FILE, JSON.stringify(ticketsData, null, 2));
}

function getNextTicketNumber(guildId) {
  if (!ticketsData[guildId]) ticketsData[guildId] = { count: 0, tickets: {} };
  ticketsData[guildId].count = (ticketsData[guildId].count || 0) + 1;
  return ticketsData[guildId].count;
}

function getTicketCategory(guild) {
  return guild.channels.cache.find(ch => ch.name === '📋-tickets' && ch.type === ChannelType.GuildCategory);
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
client.once(Events.ClientReady, () => {
  console.log(`Bot listo: ${client.user.tag}`);
});

/* ---------- Slash commands handling ---------- */
client.on(Events.InteractionCreate, async interaction => {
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

      await interaction.editReply({
        content: reply
      });

    } catch (error) {
      console.error(error);
      await interaction.editReply("❌ Error al generar respuesta");
    }
  }

  // 🎟️ SISTEMA DE TICKETS
  if (commandName === 'ticket-open') {
    const ticketReason = interaction.options.getString('razon');
    const ticketNumber = getNextTicketNumber(interaction.guildId);
    const ticketName = `ticket-${ticketNumber}`;

    try {
      // Crear categoría de tickets si no existe
      let category = getTicketCategory(interaction.guild);
      if (!category) {
        category = await interaction.guild.channels.create({
          name: '📋-tickets',
          type: ChannelType.GuildCategory,
        });
      }

      // Crear canal privado del ticket
      const ticketChannel = await interaction.guild.channels.create({
        name: ticketName,
        type: ChannelType.GuildText,
        parent: category.id,
        permissionOverwrites: [
          {
            id: interaction.guild.id,
            deny: [PermissionFlagsBits.ViewChannel],
          },
          {
            id: interaction.user.id,
            allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory],
          },
          {
            id: client.user.id,
            allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ManageChannels],
          },
        ],
      });

      // Guardar info del ticket
      if (!ticketsData[interaction.guildId]) ticketsData[interaction.guildId] = { count: ticketNumber, tickets: {} };
      ticketsData[interaction.guildId].tickets[ticketNumber] = {
        userId: interaction.user.id,
        channelId: ticketChannel.id,
        reason: ticketReason,
        createdAt: new Date().toISOString(),
        status: 'open'
      };
      saveTickets();

      // Enviar embed bonito en el canal del ticket
      const ticketEmbed = new EmbedBuilder()
        .setTitle(`🎟️ Ticket #${ticketNumber}`)
        .setDescription(`**Razón:** ${ticketReason}`)
        .setColor('#10b981')
        .addFields(
          { name: 'Usuario', value: `${interaction.user}`, inline: true },
          { name: 'Estado', value: 'Abierto ✅', inline: true },
          { name: 'Creado', value: `<t:${Math.floor(Date.now() / 1000)}:R>`, inline: true }
        )
        .setFooter({ text: `Use /ticket-close para cerrar este ticket` })
        .setTimestamp();

      await ticketChannel.send({ embeds: [ticketEmbed] });

      // Responder al usuario
      return interaction.reply({
        content: `✅ Ticket #${ticketNumber} creado exitosamente: ${ticketChannel}`,
        ephemeral: true
      });

    } catch (error) {
      console.error(error);
      return interaction.reply({ content: '❌ Error al crear el ticket', ephemeral: true });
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

      // Actualizar estado del ticket
      ticketsData[interaction.guildId].tickets[ticketNumber].status = 'closed';
      ticketsData[interaction.guildId].tickets[ticketNumber].closedAt = new Date().toISOString();
      saveTickets();

      // Mensaje de cierre
      const closeEmbed = new EmbedBuilder()
        .setTitle('🎟️ Ticket Cerrado')
        .setDescription(`Ticket #${ticketNumber} ha sido cerrado`)
        .setColor('#ef4444')
        .addFields(
          { name: 'Razón Original', value: ticket.reason, inline: false },
          { name: 'Creado', value: new Date(ticket.createdAt).toLocaleString(), inline: true },
          { name: 'Cerrado', value: new Date().toLocaleString(), inline: true }
        )
        .setFooter({ text: 'El canal será eliminado en 10 segundos...' })
        .setTimestamp();

      await interaction.reply({ embeds: [closeEmbed] });

      // Eliminar canal después de 10 segundos
      setTimeout(() => {
        interaction.channel.delete().catch(console.error);
      }, 10000);

    } catch (error) {
      console.error(error);
      return interaction.reply({ content: '❌ Error al cerrar el ticket', ephemeral: true });
    }
  }

  if (commandName === 'ticket-list') {
    const tickets = ticketsData[interaction.guildId]?.tickets || {};
    const ticketList = Object.entries(tickets)
      .map(([num, data]) => `**#${num}** - ${data.reason} (${data.status})`)
      .join('\n') || 'No hay tickets';

    const listEmbed = new EmbedBuilder()
      .setTitle('📋 Lista de Tickets')
      .setDescription(ticketList)
      .setColor('#3b82f6')
      .setTimestamp();

    return interaction.reply({ embeds: [listEmbed], ephemeral: true });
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
