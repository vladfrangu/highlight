# Legitimate interest assessment: scanning server messages

This document records why Highlight relies on legitimate interest (GDPR article 6(1)(f)) to read messages posted in servers it has been added to, including messages from people who never used it. The [Privacy Policy](/docs/PRIVACY_POLICY.md) refers to it in section 3. The controller is Vlad Frangu; contact `highlight-gdpr@vladfrangu.dev`.

Last reviewed: 2026-12-19.

## 1. Purpose

Members of a server ask Highlight to tell them when a word or pattern they chose is posted in a channel they can read. The interest is theirs, in following conversations without reading every channel, and ours, in providing the service they asked for. It is a lawful and ordinary interest: Discord offers the same thing natively for mentions.

## 2. Necessity

Matching a message against a pattern requires reading the message. There is no way to do it with less:

- Consent from every author is not workable. A server has members who never interact with Highlight, and a bot cannot ask each of them before their first message.
- Contract covers the member who set the pattern, not the author of the message.
- Processing is limited to what matching needs. Matching runs in memory and the text is then discarded. It is not written to the database or logged, and we do not send message text to any external service for matching. When a message matches, and depending on the notification settings, an excerpt is sent to eligible recipients as a Discord direct message, as described in the next section.

## 3. Balancing

### What authors can reasonably expect

A message posted in a server channel is already readable by every member with access to that channel, and members already receive notifications containing message text when they are mentioned. A notification from Highlight goes only to a member of the same server who can view that channel at the moment of sending. Nobody gains access to text they could not already read.

### Impact on authors

| Risk                                                                 | Why it matters                                                  | What limits it                                                                                                                                                                                                                                                                                           |
| -------------------------------------------------------------------- | --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A copy of the message lands in another member's direct messages      | It outlives an edit, a deletion, or the recipient losing access | The default style sends the matching message and author only. Earlier messages require staff to turn them on. Servers and recipients can reduce it to a link.                                                                                                                                            |
| Uninvolved people's messages are copied as context                   | They did not write the matching message                         | Off by default. Opted-out authors are never included.                                                                                                                                                                                                                                                    |
| Someone uses patterns to follow a specific person                    | Monitoring                                                      | Forbidden by the Terms of Service. The owner can restrict users and servers. Authors can opt out.                                                                                                                                                                                                        |
| Content from restricted places reaches someone who should not see it | Private threads, age-restricted channels                        | Permission and thread-membership checks at send time. Age-restricted channels are excluded unless the recipient, an adult, turned them on.                                                                                                                                                               |
| Authors do not know Highlight is present                             | Transparency                                                    | The bot's profile says it reads messages and names the opt-out command. Server administrators are required to tell their members. The Privacy Policy is public.                                                                                                                                          |
| Stored data builds up                                                | Retention                                                       | No message text is stored. Patterns and settings are deleted 14 days after Highlight is removed from a server, or 14 days after Highlight notices a member has left, which happens the next time one of their patterns would have matched. See the weaknesses below. Logs and backups have fixed limits. |

### The author's control

Anyone can opt out with one command, in any server or in a direct message with Highlight, without having used it and without giving a reason. From then on their messages are not scanned and never appear in a notification. This is how the right to object (article 21) is exercised, and it is honoured unconditionally.

## 4. Outcome

The processing is necessary for the purpose, limited to in-memory matching, discloses text only to people who could already read it, and can be stopped by the author at any time. We conclude that the interests of authors do not override the legitimate interest in providing the service.

## 5. Known weaknesses

- The notice depends on the bot's profile and on server administrators. Highlight does not message members itself, because unsolicited messages from a bot would break Discord's Developer Policy and annoy the people it is meant to inform.
- Copies already delivered are not recalled when the original is deleted. Tracking them would mean storing a link between each author and each recipient, which is more personal data than the problem justifies.

- A member who leaves a server is only noticed when one of their patterns there would next have matched. If none ever does, their patterns for that server stay until they remove them or ask for deletion, or until Highlight is removed from the server. This data concerns only the member who set the patterns, not the authors this assessment is about. Detecting departures reliably would need Discord's Guild Members intent or a record of every member's activity, and both mean processing more data about more people.

## 6. Review

This assessment is reviewed when the notification contents, the default style, the recipients or the retention periods change.
