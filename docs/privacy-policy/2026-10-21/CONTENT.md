# Highlight Privacy Policy

This policy explains what data Highlight, the Discord application with ID `419164839835992075`, processes and why. The controller is Vlad Frangu (`vladfrangu`), based in Romania, referred to below as "we" or "us". The EU General Data Protection Regulation (GDPR) applies. For privacy and data requests write to `highlight-gdpr@vladfrangu.dev`.

This policy covers only the public instance identified by the application ID above. Self-hosted copies and instances with a different application ID are run by other people and are not covered.

## In short

- Highlight reads messages in servers it is in, compares them in memory against the words and patterns people set, and discards them. Message text is never stored.
- When a message matches, the highlighted person gets a direct message with a link and, depending on server settings, some surrounding context.
- We store your settings and patterns, keyed by your Discord user ID, for as long as you keep them.
- We do not sell data, show ads, build profiles or share data with anyone except Discord, which delivers the service, and our hosting provider, which stores it in the European Union.
- You can opt out, delete your patterns, and request a copy or deletion of everything we hold.

## 1. Data you give us

When you use Highlight's commands we store, keyed by your Discord user ID:

| Data                                                  | Why                                          |
| ----------------------------------------------------- | -------------------------------------------- |
| Words and regular expressions, per server             | To know what to notify you about             |
| Ignored users and channels, per server                | To not notify you about them                 |
| Globally ignored user IDs                             | To not notify you about them in any server   |
| Grace period                                          | To delay notifications while you are active  |
| Age-restricted channel preference                     | To include or exclude those channels         |
| Opt-out status and the time you opted out             | To stop processing for you                   |
| Count of failed direct messages and a cooldown expiry | To pause attempts when we cannot message you |

Legal basis: this processing is necessary to provide the service you asked for by using the commands (GDPR article 6(1)(b)).

## 2. Server settings

Server staff can set, keyed by the server ID:

- The notification style, which controls whether notifications include surrounding messages and author names.
- The channels where messages from bots and webhooks may trigger notifications, together with the ID of the staff member who added each one and when.

Legal basis: providing the service the server administrator asked for, and our legitimate interest in letting servers control what leaves them (GDPR article 6(1)(b) and 6(1)(f)).

## 3. Messages in servers where Highlight is present

### Scanning

Highlight receives every message posted in a server it is in, including messages from people who have never used it. Each message's text is compared in memory against the patterns set by members of that server, then discarded. Message text is not stored, logged or sent anywhere unless it matches. Messages from bots and webhooks are only scanned in channels that server staff have enabled for that purpose.

If you have opted out, your messages are not scanned and are not included in the context of anyone else's notification.

Legal basis: our legitimate interest in providing the notification service that members of the server asked for (GDPR article 6(1)(f)), balanced by in-memory processing only, no storage, and an opt-out available to everyone.

### Notifications

When a message matches your pattern, Highlight sends you a direct message containing a link to the message, the matching text and, depending on the server's notification style, the author's name and up to five preceding messages. Four styles exist: with context and authors, with context but without authors, without context but with the author, and with neither. The server's administrators choose the style.

Your own permissions matter too. You only receive a notification for a channel you can view, and you only receive preceding messages from a channel where you can read message history.

### Activity timestamps

Only if you set a grace period, Highlight records the last time you posted, edited, reacted or started typing in a channel, as a user ID, channel ID, server ID and timestamp. This is used solely to decide whether to delay a notification. These records are cleared when you remove your grace period or opt out, are deleted when the channel or server goes away, and are purged after 30 days of inactivity.

## 4. Operational logs

To keep Highlight working we keep two kinds of records in private Discord channels that only we can read:

- When Highlight is added to or removed from a server: the server's name, ID, member count, creation date and the owner's username.
- When a command fails unexpectedly: the error and its stack trace, the command name and the file it came from. These may incidentally contain Discord IDs.

The running process also writes short-lived diagnostic logs on the host. These records are used only to check that Highlight functions as intended and to fix problems. They are not analysed for any other purpose and are kept indefinitely. Legal basis: our legitimate interest in operating a working service (GDPR article 6(1)(f)).

The statistics command shows only aggregate counts, such as the number of servers and users.

## 5. What we do not do

- We do not store message content.
- We do not sell or rent data, show advertising, or share data with anyone except as described in this policy. We do not "sell" or "share" personal data as those terms are defined in United States state privacy laws.
- We do not build profiles or make automated decisions about you.
- We do not use analytics or tracking services.

## 6. Where data is stored and who can access it

Data is stored on servers located in the European Union, rented from a hosting provider that acts as our processor and does not access the data for its own purposes. Only the controller has access to the database and the host. If the storage location ever changes, we will update this policy.

Discord Inc. delivers the service and is a separate controller for everything that happens on Discord, including the direct messages Highlight sends you. Discord's own [Privacy Policy](https://discord.com/privacy) and [Terms of Service](https://discord.com/terms) govern that processing, including any transfers outside the European Union.

## 7. How long we keep data

| Data                                     | Kept until                                                                                                                  |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Your patterns, ignore lists and settings | You remove them or request deletion. They are not deleted automatically when Highlight leaves a server or when you opt out. |
| Server settings                          | Staff remove them or request deletion. They are not deleted automatically when Highlight leaves the server.                 |
| Bot-parsing channel entries              | Staff remove them, or the channel is deleted.                                                                               |
| Activity timestamps                      | You remove your grace period or opt out, the channel or server is deleted, or 30 days of inactivity pass.                   |
| Operational logs                         | Indefinitely.                                                                                                               |

Deleting your patterns through the commands removes them immediately. If you want everything we hold about you removed, ask us as described below.

## 8. Your rights

We extend the rights below to everyone, wherever you live, not only to people the GDPR protects. Under the GDPR you can ask us to:

- Tell you what data we hold about you and give you a copy.
- Correct it.
- Delete it.
- Restrict or object to its processing.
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
