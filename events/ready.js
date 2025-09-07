const { ActivityType } = require('discord.js')
const config = require('../config')
const {
	SlashCommandBuilder,
	EmbedBuilder,
	Colors,
	StringSelectMenuBuilder,
	StringSelectMenuOptionBuilder,
	ActionRowBuilder,
	ButtonBuilder,
	ButtonStyle
} = require('discord.js');
const moment = require('moment');
const { v4: uuidv4 } = require('uuid');

module.exports = {
	name: 'ready',
	once: true,
	async execute(client) {
		console.log(`Ready! Logged in as ${client.user.tag}`)

		client.user.setPresence({
			activities: [{
				name: 'Play 10 mans now!',
				type: ActivityType.Playing,
			}],
			status: 'playing',
		})

		const guild = client.guilds.cache.get(config.guild.ID)
		if (!guild) return console.error('Guild not found or bot is not in the specified guild.');

		if (false) {
			try {
				const commands = await guild.commands.fetch()

				if (commands && commands.size > 0) {
					console.log(`Deleting ${commands.size} commands in guild ${config.guild.ID}...`)
					for (const command of commands.values()) {
						await guild.commands.delete(command.id)
						console.log(`Deleted guild command: ${command.name}`)
					}
					console.log(`All commands in guild ${config.guild.ID} have been deleted.`)
				} else {
					console.log(`No commands found in guild ${config.guild.ID}.`)
				}
			} catch (error) {
				console.error(`Error deleting commands in guild ${config.guild.ID}:`, error)
			}
		}

		const main_channel = await client.channels.fetch(config.guild.main_channel_ID)

		if (main_channel) {
			const embed = new EmbedBuilder()
				.setTitle(`${config.settings.title}`)
				.setDescription(`Welcome to ${config.settings.title}!\n\n` +
					`Use the buttons below to manage your spot in the queue: \n` +
					`✅ ** Join Queue ** – Add yourself to the 10 Mans queue.\n` +
					`❌ ** Leave Queue ** – Remove yourself from the queue.\n` +
					`📋 ** See Queue ** – View who is currently queued up.\n\n` +
					`Once ${config.settings.min_players} players have joined, teams will be randomized and the match will begin.`)
				.setColor(Colors.Red)
				.setTimestamp()
				.setFooter({ text: `Made by Freaky - ${moment().year()}` })

			const buttons = [
				new ButtonBuilder()
					.setCustomId('join_queue')
					.setLabel('Join Queue')
					.setStyle(ButtonStyle.Success),
				new ButtonBuilder()
					.setCustomId('leave_queue')
					.setLabel('Leave Queue')
					.setStyle(ButtonStyle.Danger),
				new ButtonBuilder()
					.setCustomId('see_queue')
					.setLabel('See Queue')
					.setStyle(ButtonStyle.Secondary)
			]

			const row = new ActionRowBuilder().addComponents(buttons)

			try {
				let fetched
				do {
					fetched = await main_channel.messages.fetch({ limit: 100 })
					if (fetched.size > 0) await main_channel.bulkDelete(fetched, true)
				} while (fetched.size >= 2);
			} catch (error) {
				console.error('Error deleting messages:', error);
			}

			await main_channel.send({
				content: ` `,
				embeds: [embed],
				components: [row],
				ephemeral: false
			})
		}
	},
}