// @ts-check

const {
	SlashCommandBuilder,
	EmbedBuilder,
	Colors,
	StringSelectMenuBuilder,
	StringSelectMenuOptionBuilder,
	ActionRowBuilder,
	PermissionFlagsBits
} = require('discord.js')
const { get_player_from_db_by_discord_ID, get_game_by_ID } = require('../utils/queue.js')
const config = require('../config')

module.exports = {
	data: new SlashCommandBuilder()
		.setName('killmatch')
		.setDescription('Resets the map ban of this match! (Admin only)')
		.setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
		.setDMPermission(false),

	/**
	 * @param {import('discord.js').ChatInputCommandInteraction} interaction
	 */
	async execute(interaction) {
		if (interaction.commandName != 'killmatch') return

		if (interaction.guildId != config.guild.ID) return

		await interaction.deferReply({ ephemeral: true })

		if (!interaction.channel.name.includes('game-')) return await interaction.editReply({
			content: `You are unable to run this command outside of an game channel.`,
			ephemeral: true
		})

		const game_ID = interaction.channel.name.split('-')[1]

		if (!game_ID) return await interaction.editReply({
			content: `Unable to find current game ID, please inform staff.`,
			ephemeral: true
		})

		const game = get_game_by_ID(game_ID)

		if (!game?.ID) return await interaction.editReply({
			content: `Unable to find current game.`,
			ephemeral: true
		})

		interaction.channel.delete()
	},
};
