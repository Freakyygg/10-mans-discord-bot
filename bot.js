const fs = require('fs')
const config = require('./config')
const { Client ,GatewayIntentBits, Collection, Partials } = require('discord.js')

/**
 * Client initialization
 */
const client = new Client({
intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.DirectMessages,
        GatewayIntentBits.MessageContent,
    ],
    partials: [
        Partials.Channel,
        Partials.GuildMessages,
    ],
})

/**
 * Commands
 */
const commandFiles = fs.readdirSync('./commands').filter(file => file.endsWith('.js'))

const commands = []

client.commands = new Collection()

for (const file of commandFiles) {
	const command = require(`./commands/${file}`)
	commands.push(command.data.toJSON())
	client.commands.set(command.data.name, command)
}

/**
 * Events
 */
const eventFiles = fs
	.readdirSync('./events')
	.filter(file => file.endsWith('.js'))

for (const file of eventFiles) {
	const event = require(`./events/${file}`)

	if (event.once) {
		client.once(event.name, (...args) => event.execute(...args, commands))
	} else {
		client.on(event.name, (...args) => event.execute(...args, commands))
	}
}


/**
 * Client Login
 */
client.login(config.bot.token)