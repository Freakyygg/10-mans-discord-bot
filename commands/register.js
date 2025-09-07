// @ts-check

const {
	SlashCommandBuilder,
	EmbedBuilder,
	Colors,
	StringSelectMenuBuilder,
	StringSelectMenuOptionBuilder,
	ActionRowBuilder
} = require('discord.js')
const { add_player_to_db, get_player_from_db_by_discord_ID } = require('../utils/queue.js')
const config = require('../config')

module.exports = {
	data: new SlashCommandBuilder()
		.setName('register')
		.setDescription('lets you register yourself to compete in the 10 mans!')
		.addStringOption(option =>
			option.setName('ubisoft')
				.setDescription('Your Ubisoft connect name!')
				.setRequired(true)
		)
		.setDMPermission(false),

	/**
	 * @param {import('discord.js').ChatInputCommandInteraction} interaction
	 */
	async execute(interaction) {
		if (interaction.commandName != 'register') return

		if (interaction.guildId != config.guild.ID) return

		await interaction.deferReply({ ephemeral: true })

		const ubisoft_name = interaction.options.getString('ubisoft') ?? ''

		if (!ubisoft_name || (ubisoft_name && ubisoft_name?.length < 5)) {
			return await interaction.editReply({
				content: `Ubisoft connect name empty or too short.`,
				ephemeral: true
			})
		}

		if (get_player_from_db_by_discord_ID(interaction.user.id)) {
			return await interaction.editReply({
				content: `You are already registered.`,
				ephemeral: true
			})
		}

		add_player_to_db(interaction.user.globalName ?? interaction.user.username, interaction.user.id, ubisoft_name)

		return await interaction.editReply({
			content: `Successfully registered, your are now able to compete.`,
			ephemeral: true
		})
	},
};
