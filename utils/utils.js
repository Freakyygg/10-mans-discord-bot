const config = require('../config')
const axios = require('axios')

module.exports = {
	uc_first: function (string) {
		if (typeof string !== 'string' || string.length === 0) return string;
		return string[0].toUpperCase() + string.slice(1);
	}
}