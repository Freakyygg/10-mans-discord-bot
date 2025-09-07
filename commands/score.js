// @ts-check

const {
	SlashCommandBuilder,
	EmbedBuilder,
	Colors,
	StringSelectMenuBuilder,
	StringSelectMenuOptionBuilder,
	ActionRowBuilder,
	PermissionFlagsBits,
	PermissionsBitField
} = require('discord.js')
const { get_player_from_db_by_discord_ID, get_game_by_ID, set_score_for_game, set_state_key_for_game } = require('../utils/queue.js')
const config = require('../config')

module.exports = {
	data: new SlashCommandBuilder()
		.setName('score')
		.setDescription('Enter the score of the match')
		.setDMPermission(false)
		.addIntegerOption(option =>
			option.setName('score_team_1')
				.setDescription('Enter the score of team 1')
				.setRequired(true)
		).addIntegerOption(option =>
			option.setName('score_team_2')
				.setDescription('Enter the score of team 2')
				.setRequired(true)
		),

	/**
	 * @param {import('discord.js').ChatInputCommandInteraction} interaction
	 */
	async execute(interaction) {
		try {
			if (interaction.commandName != 'score') return

			if (interaction.guildId != config.guild.ID) return

			await interaction.deferReply({ ephemeral: true })

			const score_team_1 = interaction.options.getInteger('score_team_1')
			const score_team_2 = interaction.options.getInteger('score_team_2')

			if (score_team_1 < 0 || score_team_1 > 20) return await interaction.editReply({
				content: `Invalid score for team 1.`,
				ephemeral: true
			})

			if (score_team_2 < 0 || score_team_2 > 20) return await interaction.editReply({
				content: `Invalid score for team 2.`,
				ephemeral: true
			})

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

			if (game.state_key < 1) return await interaction.editReply({
				content: `Wrong match state, unable to set a score.`,
				ephemeral: true
			})

			const is_admin = interaction.member.permissions.has(PermissionsBitField.Flags.Administrator)

			if (!is_admin) {
				const player = get_player_from_db_by_discord_ID(interaction.user.id)

				if (!player) return await interaction.editReply({
					content: `You are not part of this match.`,
					ephemeral: true
				})

				const is_captain_1 = player.discord_ID == game.captain_team_1
				const is_captain_2 = player.discord_ID == game.captain_team_2

				if (!is_captain_1 && !is_captain_2) return await interaction.editReply({
					content: `You are unable to ban maps, due to missing permissions (not a captain).`,
					ephemeral: true
				})

				if (game.score_set_by == interaction.user.id) return await interaction.editReply({
					content: `You already set the score before, you need to wait until its confirmed by the other team.`,
					ephemeral: true
				})
			}

			if (game.state_key < 2) {
				set_score_for_game(game.ID, score_team_1, score_team_2, 2, interaction.user.id)

				await interaction.channel.send({ content: `<@${interaction.user.id}> set the score of team 1 to: **${score_team_1}** and team 2: **${score_team_2}**. Waiting for confirmation...` })

				return await interaction.editReply({
					content: `Score added, waiting for the other team to confirm.`,
					ephemeral: true
				})
			} else if (game.state_key == 2) {
				if (game.score_team_1 == score_team_1 && game.score_team_2 == score_team_2) {
					set_score_for_game(game.ID, score_team_1, score_team_2, 3)

					await interaction.channel.send({ content: `<@${interaction.user.id}> confirmed the score. The game is now closed, thanks for playing.` })

					return await interaction.editReply({
						content: `Score confirmed, match is closed now.`,
						ephemeral: true
					})
				} else {
					if (!is_admin) {
						set_state_key_for_game(game.ID, 4)

						await interaction.channel.send({ content: `<@${interaction.user.id}> entered an invalid score, admin needed.` })

						return await interaction.editReply({
							content: `Score is invalid, admin needed to resolve.`,
							ephemeral: true
						})
					} else {
						set_score_for_game(game.ID, score_team_1, score_team_2, 3)

						await interaction.channel.send({ content: `<@${interaction.user.id}> set the result as an admin. The game is now closed, thanks for playing.` })

						return await interaction.editReply({
							content: `Score has been overwritten via admin function. Match is closed.`,
							ephemeral: true
						})
					}
				}
			} else {
				if (!is_admin) {
					return await interaction.editReply({
						content: `Only admins are able to change / set the score, in this match state.`,
						ephemeral: true
					})
				}

				set_score_for_game(game.ID, score_team_1, score_team_2, 3)

				await interaction.channel.send({ content: `<@${interaction.user.id}> set the result as an admin. The game is now closed, thanks for playing.` })

				return await interaction.editReply({
					content: `Score has been overwritten via admin function. Match is closed.`,
					ephemeral: true
				})
			}
		} catch (error) {
			// console.error(error)
		}
	},
};
