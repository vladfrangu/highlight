# Highlight Privacy Policy

This policy explains what data Highlight, the Discord application with ID `419164839835992075`, processes and why. The controller is Vlad Frangu (`vladfrangu`), based in Romania, referred to below as "we" or "us". The EU General Data Protection Regulation (GDPR) applies. For privacy and data requests write to `highlight-gdpr@vladfrangu.dev`.

This policy covers only the public instance identified by the application ID above. Self-hosted copies and instances with a different application ID are run by other people and are not covered.

## In short

- Highlight reads messages in servers it is in, including yours if you never used it, compares them in memory against the words and patterns people set, and discards them. We do not keep message text on our systems.
- When a message matches, the highlighted person gets a direct message with a link and, depending on the server's settings and their own, the matching message, its author's name and some earlier messages. That copy stays in their Discord direct messages; we do not track or recall it.
- We store your settings and patterns, keyed by your Discord user ID, until you remove them or they expire as described in section 7.
- We do not sell data, show ads, build profiles or share data with anyone except Discord, which delivers the service, and our hosting provider, which stores it in the European Union.
- Anyone can opt out, whether or not they use Highlight. You can also delete your patterns and request a copy or deletion of everything we hold.

## 1. Data you give us

When you use Highlight's commands we store, keyed by your Discord user ID:

| Data                                                  | Why                                          |
| ----------------------------------------------------- | -------------------------------------------- |
| Words and regular expressions, per server             | To know what to notify you about             |
| Ignored users and channels, per server                | To not notify you about them                 |
| Globally ignored user IDs                             | To not notify you about them in any server   |
| Grace period                                          | To delay notifications while you are active  |
| Age-restricted channel preference                     | To include or exclude those channels         |
| Your notification style, if you set one               | To send you less than the server allows      |
| Opt-out status and the time you opted out             | To stop processing for you                   |
| Count of failed direct messages and a cooldown expiry | To pause attempts when we cannot message you |

Legal basis: this processing is necessary to provide the service you asked for by using the commands (GDPR article 6(1)(b)).

## 2. Server settings

Server staff can set, keyed by the server ID:

- The notification style, which controls whether notifications include the matching message, author names and earlier messages.
- The channels where messages from bots and webhooks may trigger notifications, together with the ID of the staff member who added each one and when.

Legal basis: providing the service the server administrator asked for, and our legitimate interest in letting servers control what leaves them (GDPR article 6(1)(b) and 6(1)(f)).

## 3. Messages in servers where Highlight is present

### Where this data comes from

We receive messages from Discord, not from you directly, because a server you are in has added Highlight. This applies to everyone who posts in that server, including people who have never used Highlight. The data involved is the message text, its author's Discord user ID and display name, and the IDs of the channel and server. Server administrators are required by our Terms of Service to tell their members that Highlight is present.

### Scanning

Highlight receives every message posted in a server it is in, including messages from people who have never used it. Each message's text is compared in memory against the patterns set by members of that server, then discarded. Message text is not stored, logged or sent anywhere unless it matches. When it matches, it is sent as described under Notifications below. Messages from bots and webhooks are only scanned in channels that server staff have enabled for that purpose.

Legal basis: our legitimate interest, and that of the members who set patterns, in providing the notification service they asked for (GDPR article 6(1)(f)). We weighed this against the interests of the people whose messages are read; the reasoning is published in our [legitimate interest assessment](/docs/legitimate-interest-assessment.md).

### Your right to object

You can object to this processing at any time by opting out with the opt-out command. It works in any server and in a direct message with Highlight, you do not need to have used Highlight before, and you do not need to give a reason. Once you have opted out, your messages are not scanned and are not included in anyone else's notification.

If you would rather not use the command, email `highlight-gdpr@vladfrangu.dev`:

- With your Discord user ID, to opt yourself out.
- With a server ID, if you own that server or have the Administrator or Manage Server permission in it, to exclude the whole server.

Excluding a server means three things:

1. Highlight leaves the server.
2. All data stored for the server is deleted straight away, without the 14-day delay in section 7: its settings and every member's patterns and ignore lists there.
3. We keep one record, the server ID marked as excluded, so that adding Highlight again does not quietly restart processing. If it is added again, it reads no messages there, and anyone who runs a command is told that the server was excluded on request and that an administrator can contact support to reverse it.

Both requests are verified, so that nobody can opt out someone else or exclude a server they do not run:

- For a user ID, we may ask you to confirm the request from that Discord account.
- For a server ID, we reply to your email with a one-time verification code. You join the [support server](https://discord.gg/C6D9bge) and submit the code there from a Discord account that owns the server or has the Administrator or Manage Server permission in it. We check this against the server as Highlight sees it, and process the exclusion once the code is accepted.

We use your email address and the code only to handle the request.

### Notifications

When a message matches your pattern, Highlight sends you a direct message. What it contains depends on the notification style:

| Style                                      | Contents                                                      |
| ------------------------------------------ | ------------------------------------------------------------- |
| Link only                                  | A link to the message and the pattern that matched            |
| Message                                    | The above, plus the text of the matching message              |
| Message and author                         | The above, plus the author's name                             |
| Message and context                        | The matching message and up to five messages posted before it |
| Message, context and authors (the default) | The above, plus the authors' names                            |

Server administrators choose the style for their server. Unless they choose another one, notifications include earlier messages and authors' names. You can choose a stricter style for yourself, which applies in every server, but never a more revealing one than the server allows.

Who receives a notification: only a member of the same server who set the matching pattern and who, at the moment of sending, can view the channel the message was posted in. For a private thread they must also be able to read that thread. Earlier messages are only included if they can read the channel's message history. Notifications are not sent to anyone else, and the message's author is not told who was notified.

The copy in a notification is held by Discord in the recipient's direct messages, not by us. We do not track delivered notifications and do not recall or update them. A copy stays in the recipient's direct messages if the original message is later edited or deleted, or if the recipient later loses access to the channel.

### Activity timestamps

Only if you set a grace period, Highlight records the last time you posted, edited, reacted or started typing in a channel, as a user ID, channel ID, server ID and timestamp. This is used solely to decide whether to delay a notification. These records are cleared when you remove your grace period or opt out, are deleted when the channel or server goes away, and are purged after 30 days of inactivity.

## 4. Operational logs

To keep Highlight working we keep three kinds of records:

- In a private Discord channel that only we can read, when Highlight is added to or removed from a server: the server's name, ID, member count and creation date, and the owner's username and user ID.
- In a private Discord channel that only we can read, when a command fails unexpectedly: the error and its stack trace, the command name and the file it came from. These may incidentally contain Discord IDs.
- On the host, diagnostic logs written by the running process. These contain Discord IDs and, when a pattern cannot be compiled, that pattern. They never contain message text.

These records are used only to check that Highlight functions as intended, to fix problems and to investigate abuse. They are not analysed for any other purpose. Each is kept for up to 365 days. Legal basis: our legitimate interest in operating a working service (GDPR article 6(1)(f)).

The statistics command shows only aggregate counts, such as the number of servers and users.

## 5. What we do not do

- We do not keep message content on our systems.
- We do not sell or rent data, show advertising, or share data with anyone except as described in this policy. We do not "sell" or "share" personal data as those terms are defined in United States state privacy laws.
- We do not build profiles or make automated decisions about you.
- We do not use analytics or tracking services.

## 6. Where data is stored and who can access it

Data is stored on servers located in the European Union, rented from a hosting provider. Encrypted backups of the database are kept with a storage provider, also in the European Union. The backups are encrypted before they leave our host, so the storage provider cannot read them. Both providers act as our processors and do not access the data for their own purposes. Only the controller has access to the database, the host and the backup keys. If a storage location ever changes, we will update this policy.

Discord Inc. delivers the service and is a separate controller for everything that happens on Discord, including the direct messages Highlight sends. Discord's own [Privacy Policy](https://discord.com/privacy) and [Terms of Service](https://discord.com/terms) govern that processing, including any transfers outside the European Union.

## 7. How long we keep data

| Data                                                 | Kept until                                                                                                                                                           |
| ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Your patterns and ignore lists in a server           | You remove them or request deletion; or 14 days after Highlight is removed from the server; or 14 days after Highlight notices that you are no longer in the server. |
| Your global settings and globally ignored users      | You remove them or request deletion. Removed automatically once you have no patterns left in any server and every setting is at its default.                         |
| Server settings and bot-parsing channel entries      | Staff remove them, the channel is deleted, or 14 days after Highlight is removed from the server.                                                                    |
| Activity timestamps                                  | You remove your grace period or opt out, the channel or server is deleted, or 30 days of inactivity pass.                                                            |
| Failed direct message count and cooldown             | A direct message to you succeeds, you reset the cooldown, or your other data is deleted.                                                                             |
| Opt-out record (your user ID, the flag and the time) | You opt back in. See below.                                                                                                                                          |
| Server exclusion record (the server ID)              | An administrator of the server asks us to reverse it.                                                                                                                |
| Operational logs                                     | Up to 365 days, or longer only where the law requires it.                                                                                                            |
| Encrypted database backups                           | 7 days. Data deleted from the database disappears from backups within that time.                                                                                     |

The 14-day delay exists so that removing Highlight by accident, or leaving and rejoining a server, does not erase everyone's patterns. If Highlight is added back, or you return, within that time, nothing is deleted. Highlight does not track who is in a server. It notices that you left only the next time one of your patterns there would have matched. If that never happens, your patterns for that server stay until you remove them or request deletion, or until Highlight is removed from the server. We chose this over the alternatives, which are receiving every member's join and leave events or recording everyone's activity, because both mean processing more data about more people.

### Opting out is not deletion

Opting out is a pause. It stops notifications to you and stops your messages from being scanned, and it keeps your patterns and settings so that opting back in restores them. Deleting your patterns through the commands removes them immediately. A deletion request removes everything we hold about you.

One exception: if you are opted out when you ask for deletion, we keep your user ID, the opt-out flag and the time you opted out. Without that record we could not tell that your messages must not be scanned. You can ask us to delete it too, which has the same effect as opting back in.

## 8. Your rights

We extend the rights below to everyone, wherever you live, not only to people the GDPR protects. Under the GDPR you can ask us to:

- Tell you what data we hold about you and give you a copy.
- Correct it.
- Delete it.
- Restrict or object to its processing. Opting out, described in section 3, is the quickest way to object.
- Provide it in a portable format.

You can do this with the data command where available, by opening a ticket in the [support server](https://discord.gg/C6D9bge), or by emailing `highlight-gdpr@vladfrangu.dev`. Because we only know you by your Discord user ID, we will ask you to make the request from the Discord account it concerns, or to prove you control it. We respond within one month.

You can also complain to a supervisory authority. In Romania that is the National Supervisory Authority for Personal Data Processing (ANSPDCP); you may instead contact the authority in the country where you live.

## 9. Children

Highlight follows Discord's minimum age requirements. Highlights from age-restricted channels are off by default and may only be turned on by adults; we rely on Discord's age gating for those channels and do not verify age ourselves.

## 10. Changes to this policy

Each version of this policy is dated and kept in this repository. The header of the published document states the version date and the date from which it applies. Changes take effect no sooner than 14 days after publication, except for changes required by law or needed for security, which may take effect immediately. We announce changes in the support server.

## 11. Contact

- Privacy and data requests: `highlight-gdpr@vladfrangu.dev`.
- Everything else: the [support server](https://discord.gg/C6D9bge).
