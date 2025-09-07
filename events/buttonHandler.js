const config = require('../config.json')
const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js')

const { add_to_queue, remove_from_queue, get_current_queue, get_player_from_db_by_discord_ID, get_game_by_ID, add_map_ban_to_db, get_map_bans_by_game_ID, set_state_key_for_game } = require('../utils/queue.js')

module.exports = {
	name: 'interactionCreate',
	once: false,
	async execute(interaction) {
		if (!interaction.isButton()) return

		const { customId, user } = interaction

		let response = null

		switch (customId) {
			case 'join_queue':
				await interaction.deferReply({
					content: 'Waiting for server response...',
					ephemeral: true
				})

				response = add_to_queue(interaction.user, interaction.client)
				break;

			case 'leave_queue':
				await interaction.deferReply({
					content: 'Waiting for server response...',
					ephemeral: true
				})

				response = remove_from_queue(interaction.user)
				break;

			case 'see_queue':
				await interaction.deferReply({
					content: 'Waiting for server response...',
					ephemeral: true
				})

				response = get_current_queue()

				const see_queue_msg = (response?.length == 0) ? `There is currently no one in the queue.` : `Current players in queue:\n${response}`

				await interaction.editReply({
					content: `${see_queue_msg}`,
					ephemeral: true
				});
				break;

			default:
				try {
					if (customId.startsWith('ban_')) {
						await interaction.deferReply({
							content: 'Waiting for server response...',
							ephemeral: false
						})

						//! This is a map ban button press
						let [action, map_name, game_ID_from_ban] = interaction.customId.split('_')

						const map_name_final = map_name.replace('_', ' ')

						if (!interaction.channel.name.includes('game-')) return await interaction.editReply({
							content: `You are unable to run this command outside of an game channel.`,
							ephemeral: true
						})

						if (!game_ID_from_ban) return await interaction.editReply({
							content: `Unable to find current game ID, please inform staff.`,
							ephemeral: true
						})

						const game = get_game_by_ID(game_ID_from_ban)

						if (!game) return await interaction.editReply({
							content: `Unable to find current game, please inform staff.`,
							ephemeral: true
						})

						if (game.state_key > 1) return await interaction.editReply({
							content: `Wrong match state, unable to ban.`,
							ephemeral: true
						})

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

						const map_pool = config.settings.maps
						const ban_order = []
						let current_banned_by_index = null

						for (let i = 0; i < map_pool.length; i++) {
							if (i % 2 === 1) {
								ban_order.push(game.captain_team_1)
							} else {
								ban_order.push(game.captain_team_2)
							}
						}

						let current_map_ban = get_map_bans_by_game_ID(game.ID)

						if (current_map_ban?.length == map_pool.length) return interaction.editReply({ content: `All maps are banned, have fun playing!`, ephemeral: true })

						const map_already_banned = current_map_ban.some(map => map.map === map_name_final)

						if (map_already_banned) return interaction.editReply({ content: `This map is already banned!`, ephemeral: true })

						let current_ban_count = (current_map_ban !== undefined) ? current_map_ban.length : 0

						if (player.discord_ID != ban_order[current_ban_count]) return interaction.editReply({ content: `<@${player.discord_ID}> It's not your turn to ban.`, ephemeral: true })

						add_map_ban_to_db(game.ID, map_name_final)

						current_map_ban = get_map_bans_by_game_ID(game.ID)

						let last_map_name = null
						const banned_map_names = current_map_ban.map(entry => entry.map)
						const map_pool_count = map_pool.length
						let is_map_pick = ((current_map_ban?.length == (map_pool_count - 1))) ? true : false
						if (is_map_pick) last_map_name = map_pool.find(map => !banned_map_names.includes(map))

						const message = await interaction.channel.messages.fetch(interaction.message.id)

						function chunkArray(array, size) {
							const chunks = []

							for (let i = 0; i < array.length; i += size) {
								chunks.push(array.slice(i, i + size))
							}

							return chunks
						}

						const rows = chunkArray(map_pool, 5).map(chunk => {
							const row = new ActionRowBuilder();
							chunk.forEach(map => {
								let disabled = current_map_ban.some(map_banned => map_banned.map === map)
								if (is_map_pick) disabled = true
								row.addComponents(
									new ButtonBuilder()
										.setCustomId(`ban_${map}_${game.ID}`)
										.setLabel(map)
										.setStyle((is_map_pick && map == last_map_name) ? ButtonStyle.Success : ButtonStyle.Danger)
										.setDisabled(disabled)
								)
							})
							return row
						})

						if (is_map_pick) {
							add_map_ban_to_db(game.ID, last_map_name)
							set_state_key_for_game(game.ID, 1)
						}

						await message.edit({ components: rows })

						let text = `<@${player.discord_ID}> selected ${map_name_final}`

						if (is_map_pick) text += `, final map is **${last_map_name}**. Good luck and have fun!\n Once you are finished with the game, both captains have to set the score via **/score**!\nAfterwards is the game finished and you can queue again!`

						return interaction.editReply({ content: `${text}` })
					}
				} catch (error) {
					console.error(error)
				}
				break;
		}

		if (!response) {
			return await interaction.editReply({
				content: `An error occurred`,
				ephemeral: true
			})
		}

		return await interaction.editReply({
			content: response.msg,
			ephemeral: true
		})
	},
};