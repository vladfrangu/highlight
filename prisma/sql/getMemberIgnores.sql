-- @param {String} $1:userId
-- @param {String} $2:guildId
SELECT
	(
		SELECT array_agg(ignored_channel_id)
		FROM guild_ignored_channels
		WHERE user_id = $1 AND guild_id = $2
	) as ignored_channels,
	(
		SELECT array_agg(ignored_user_id)
		FROM guild_ignored_users
		WHERE user_id = $1 AND guild_id = $2
	) as ignored_users
