import { NotificationStyle } from '#generated/prisma/client';
import { fromDatabaseNotificationStyle, resolveNotificationContents } from '#utils/notificationStyles';

const {
	WithContextAndAuthor: Full,
	WithContextButNoAuthor: Context,
	WithoutContextButWithAuthor: Author,
	WithoutContextOrAuthor: Message,
	LinkOnly: Link,
} = NotificationStyle;

const userStyles = [null, Full, Context, Author, Message, Link];

// For every server style, the style a notification ends up with for each user style, in the order of `userStyles`
const matrix: [server: NotificationStyle, effective: NotificationStyle[]][] = [
	[Full, [Full, Full, Context, Author, Message, Link]],
	[Context, [Context, Context, Context, Message, Message, Link]],
	[Author, [Author, Author, Message, Author, Message, Link]],
	[Message, [Message, Message, Message, Message, Message, Link]],
	[Link, [Link, Link, Link, Link, Link, Link]],
];

const combinations = matrix.flatMap(([server, effective]) =>
	userStyles.map((user, index) => ({ server, user, effective: effective[index] })),
);

describe('resolveNotificationContents', () => {
	it('should describe what each style contains on its own', () => {
		expect(resolveNotificationContents(Full)).toEqual({ context: true, author: true, linkOnly: false });
		expect(resolveNotificationContents(Context)).toEqual({ context: true, author: false, linkOnly: false });
		expect(resolveNotificationContents(Author)).toEqual({ context: false, author: true, linkOnly: false });
		expect(resolveNotificationContents(Message)).toEqual({ context: false, author: false, linkOnly: false });
		expect(resolveNotificationContents(Link)).toEqual({ context: false, author: false, linkOnly: true });
	});

	it('should cover every combination of server and user style', () => {
		const styles = Object.values(NotificationStyle);

		expect(new Set(matrix.map(([server]) => server))).toEqual(new Set(styles));
		expect(new Set(userStyles)).toEqual(new Set([null, ...styles]));
		expect(combinations).toHaveLength(styles.length * (styles.length + 1));
	});

	it.each(combinations)(
		'should resolve server $server and user $user to $effective',
		({ server, user, effective }) => {
			expect(resolveNotificationContents(server, user)).toEqual(resolveNotificationContents(effective));
		},
	);

	it.each(combinations)('should never give more than server $server allows to user $user', ({ server, user }) => {
		const allowed = resolveNotificationContents(server);
		const contents = resolveNotificationContents(server, user);

		expect(contents.context && !allowed.context).toBe(false);
		expect(contents.author && !allowed.author).toBe(false);
		expect(allowed.linkOnly && !contents.linkOnly).toBe(false);
	});

	it.each(Object.values(NotificationStyle))('should let link only win over server style %s', (server) => {
		expect(resolveNotificationContents(server, Link)).toEqual({ context: false, author: false, linkOnly: true });
	});
});

describe('fromDatabaseNotificationStyle', () => {
	it('should map the database names to the styles', () => {
		expect(fromDatabaseNotificationStyle(null)).toBeNull();
		expect(fromDatabaseNotificationStyle('WITH_CONTEXT_AND_AUTHOR')).toBe(Full);
		expect(fromDatabaseNotificationStyle('WITH_CONTEXT_BUT_NO_AUTHOR')).toBe(Context);
		expect(fromDatabaseNotificationStyle('WITHOUT_CONTEXT_BUT_WITH_AUTHOR')).toBe(Author);
		expect(fromDatabaseNotificationStyle('WITHOUT_CONTEXT_OR_AUTHOR')).toBe(Message);
		expect(fromDatabaseNotificationStyle('LINK_ONLY')).toBe(Link);
	});
});
