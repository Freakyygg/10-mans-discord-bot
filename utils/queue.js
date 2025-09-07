const config = require('../config')
const moment = require('moment');
const { v4: uuidv4 } = require('uuid');

const queue = new Set()

const { EmbedBuilder, ChannelType, Colors, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js')

const db = require('./database')

const game_state_key_translation = {
	0: 'waiting for map ban',
	1: 'playing',
	2: 'waiting for score confirmation',
	3: 'closed',
	4: 'error',
	5: 'protest'
}

module.exports = {
	add_to_queue: function (user, client) {
		const response = {
			success: false,
			msg: 'Error unable to join queue.'
		}

		if (!module.exports.get_player_from_db_by_discord_ID(user.id)) {
			response.msg = 'You need to register first! Use /register and fill in the required information.'
		} else if (!queue.has(user.id)) {
			queue.add(user.id)

			response.success = true
			response.msg = 'You have successfully joined the queue!'
		} else {
			response.msg = 'You are already in the queue!'
		}

		if (queue.size >= config.settings.min_players) module.exports.start_game(client)

		return response
	},

	remove_from_queue: function (user) {
		const response = {
			success: false,
			msg: 'Error unable to join queue.'
		}

		if (queue.has(user.id)) {
			queue.delete(user.id);

			response.success = true
			response.msg = 'You have successfully left the queue!'
		} else {
			response.msg = 'You are not in the queue!'
		}

		return response
	},

	get_current_queue: function () {
		return (queue.size > 0) ? Array.from(queue).map(id => `<@${id}>`).join('\n') : []
	},

	add_player_to_db: function (username, discord_ID, ubisoft_name) {
		const stmt = db.prepare('INSERT OR REPLACE INTO players (username, discord_ID, ubisoft_name) VALUES (?, ?, ?)')
		stmt.run(username, discord_ID, ubisoft_name)
	},

	get_player_from_db_by_discord_ID: function (discord_id) {
		return db.prepare('SELECT * FROM players WHERE discord_id = ?').get(discord_id)
	},

	add_game_to_db: function (captain_team_1, captain_team_2) {
		const stmt = db.prepare('INSERT OR REPLACE INTO games (captain_team_1, captain_team_2, score_team_1, score_team_1, state_key) VALUES (?, ?, ?, ?, ?)')
		const info = stmt.run(captain_team_1, captain_team_2, 0, 0, 0)
		return info.lastInsertRowid
	},

	get_game_by_ID: function (game_ID) {
		return db.prepare('SELECT * FROM games WHERE ID = ?').get(game_ID)
	},

	add_map_ban_to_db: function (game_ID, map) {
		const stmt = db.prepare('INSERT INTO map_bans (game_ID, map) VALUES (?, ?)')
		stmt.run(game_ID, map)
	},

	get_map_bans_by_game_ID: function (game_ID) {
		return db.prepare('SELECT * FROM map_bans WHERE game_ID = ?').all(game_ID)
	},

	get_ubi_name: function (discord_IDs) {
		const placeholders = discord_IDs.map(() => '?').join(', ')

		const stmt = db.prepare(`SELECT discord_ID, ubisoft_name FROM players WHERE discord_ID IN (${placeholders})`)

		const rows = stmt.all(...discord_IDs)

		const nameMap = new Map()
		for (const row of rows) nameMap.set(row.discord_ID, row.ubisoft_name)

		return nameMap
	},

	set_score_for_game: function (game_ID, score_team_1, score_team_2, overwrite_state_key = null, done_by = null) {
		let stmt = null

		if (!overwrite_state_key) {
			stmt = db.prepare('UPDATE games SET score_team_1 = ?, score_team_2 = ? WHERE ID = ?')
			stmt.run(score_team_1, score_team_2, game_ID)
		} else {
			if (!done_by) {
				stmt = db.prepare('UPDATE games SET score_team_1 = ?, score_team_2 = ?, state_key = ? WHERE ID = ?')
				stmt.run(score_team_1, score_team_2, overwrite_state_key, game_ID)
			} else {
				stmt = db.prepare('UPDATE games SET score_team_1 = ?, score_team_2 = ?, state_key = ?, score_set_by = ? WHERE ID = ?')
				stmt.run(score_team_1, score_team_2, overwrite_state_key, done_by, game_ID)
			}
		}
	},

	set_state_key_for_game: function (game_ID, state_key) {
		let stmt = db.prepare('UPDATE games SET state_key = ? WHERE ID = ?')
		stmt.run(state_key, game_ID)
	},

	start_game: async function (client) {
		const players = Array.from(queue).slice(0, config.settings.min_players)

		if (players.length != config.settings.min_players) return

		const guild = client.guilds.cache.get(config.guild.ID)

		if (!guild) return

		let game_ID = module.exports.random_string()

		const game_channel = guild.channels.create(
			{
				name: `Game - ${game_ID}`,
				type: ChannelType.GuildText,
				parent: config.guild.match_channels_category_ID,
				permissionOverwrites: [],
				reason: 'New Game Channel'
			}
		).then(async (channel) => {
			players.forEach(id => {
				queue.delete(id)

				channel.permissionOverwrites.edit(id, { ViewChannel: true })
			})

			const shuffled_players = [...players]

			for (let i = shuffled_players.length - 1; i > 0; i--) {
				const j = Math.floor(Math.random() * (i + 1));
				[shuffled_players[i], shuffled_players[j]] = [shuffled_players[j], shuffled_players[i]]
			}

			const team_size = Math.ceil(players.length / 2)
			const team1 = shuffled_players.slice(0, team_size)
			const team2 = shuffled_players.slice(team_size)

			const captain1 = team1[Math.floor(Math.random() * team1.length)]
			const captain2 = team2[Math.floor(Math.random() * team2.length)]

			const final_game_ID = module.exports.add_game_to_db(captain1, captain2)

			await channel.setName(`Game - ${final_game_ID}`)

			const all_player_IDs = [...team1, ...team2]
			const ubisoft_names = await this.get_ubi_name(all_player_IDs)

			function formatPlayer(id, captain_ID, ubisoft_names) {
				const tag = `<@${id}>`

				const captain = id === captain_ID ? ' (Captain)' : ''

				const uplay = ubisoft_names.get(id) ? ` [${ubisoft_names.get(id)}]` : ''

				return `${tag}${captain}${uplay}`
			}

			const team1_field = team1.map(id => formatPlayer(id, captain1, ubisoft_names)).join('\n') || 'No players';
			const team2_field = team2.map(id => formatPlayer(id, captain2, ubisoft_names)).join('\n') || 'No players';

			const team_embed = new EmbedBuilder()
				.setTitle(`${config.settings.title} - Teams (Game ID: ${final_game_ID})`)
				.setDescription(`Teams have been randomized!`)
				.setColor(Colors.Blue)
				.setTimestamp()
				.setFooter({ text: `Made by Freaky - ${moment().year()}` })
				.addFields(
					{
						name: 'Team 1',
						value: team1_field,
						inline: true
					},
					{
						name: 'Team 2',
						value: team2_field,
						inline: true
					}
				)

			await channel.send({
				content: `@here - Teams have been formed for Game ${final_game_ID}!`,
				embeds: [team_embed],
				ephemeral: false
			})

			setTimeout(async () => {
				const ban_order = []

				for (let i = 0; i < config.settings.maps.length; i++) {
					if (i % 2 === 1) {
						ban_order.push(captain1)
					} else {
						ban_order.push(captain2)
					}
				}

				const maps = new EmbedBuilder()
					.setTitle(`${config.settings.title} - Mappool (Game ID: ${final_game_ID})`)
					.setDescription(`**Captains** are able to click the buttons below to ban a map!\n <@${ban_order[0]}> you start with banning!`)
					.setColor(Colors.Red)
					.setTimestamp()
					.setFooter({ text: `Made by Freaky - ${moment().year()}` })

				const map_pool = config.settings.maps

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
						row.addComponents(
							new ButtonBuilder()
								.setCustomId(`ban_${map}_${final_game_ID}`)
								.setLabel(map)
								.setStyle(ButtonStyle.Danger)
						)
					})
					return row
				})

				await channel.send({
					content: ` `,
					embeds: [maps],
					components: rows
				})
			}, 1000)
		}).catch((err) => {
			// console.log(err)
		})
	},

	random_string: function (length = 10) {
		const characters = 'abcdefghijklmnopqrstuvwxyz0123456789'
		let result = ''

		for (let i = 0; i < length; i++) {
			const randomIndex = Math.floor(Math.random() * characters.length)
			result += characters[randomIndex]
		}

		return result
	}
}