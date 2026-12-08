# Rocketeers Feedback

Let the signed-in users of your app point at any part of a page, say what they notice about it, and
send it to Rocketeers. They click the feedback tab on the edge of the page, a bar appears at the
bottom, and every click on the page marks a spot with a number and asks what they want to say about
it. Each spot arrives at the environment with what was said, the page, the element and a screenshot
of the whole page with the element outlined.

One piece of feedback can hold up to ten spots, from as many pages, one video of the tab of two
minutes at most, and a remark on the whole. What a user is putting together is kept in their browser
until they send or discard it, so it follows them from page to page and through a reload.

The widget works in any page, with or without a framework, and lives in a single shadow root, so
your styles and the widget's never meet. Inside it uses its own copy of Preact, bundled in, which
never touches a Preact or React of your own.

## Installation

```bash
npm install @rocketeers-app/feedback
```

## Usage

Start the widget once, on the pages a signed-in user sees:

```ts
import { init } from '@rocketeers-app/feedback';

const feedback = init({
    key: 'the public feedback key of your environment',
    user: {
        identifier: 'jane@example.com',
        label: 'Jane Doe',
    },
});
```

`init` returns the running widget:

| Method | What it does |
| --- | --- |
| `setUser(user)` | Changes who the feedback is sent as. `null` takes the widget off the page. |
| `setTheme(theme)` | Switches between `'auto'`, `'light'` and `'dark'` without starting over, so an open session or a recording goes on. |
| `open()` | Opens the bar and starts pointing, as if the tab was clicked. |
| `close()` | Hides the bar and puts the tab back. What was collected so far is kept. |
| `destroy()` | Takes the widget and all of its listeners away for good. |

Calling `init` again replaces the widget that was running. On a server, where there is no
`document`, `init` does nothing, so it is safe in code that also renders there.

### The user

The widget belongs in the signed-in part of your app, so it only shows when it knows who is
looking at the page:

- `identifier` is required: whatever names the user in your app, such as an email address or an id.
- `label` is optional: a readable name, shown next to the feedback in Rocketeers.

Without an identifier nothing is rendered. In a single-page app, follow the session with `setUser`:

```ts
feedback.setUser({ identifier: user.email, label: user.name });

feedback.setUser(null);
```

### React

```tsx
import { Feedback } from '@rocketeers-app/feedback/react';

export function Layout({ user, children }) {
    return (
        <>
            {children}
            <Feedback
                publicKey="the public feedback key of your environment"
                user={user ? { identifier: user.email, label: user.name } : null}
            />
        </>
    );
}
```

`<Feedback />` renders nothing itself. It takes the options below as props, with `publicKey` in
place of `key`, follows `user` and `theme` as they change and takes the widget away when it unmounts.
`context` and the callbacks are read when they are used, so a new object or function on every render
does not start the widget over.

### Script tag

`dist/feedback.global.js` is a single file with everything in it, for pages without a build step.
Serve it from your own app and start the widget from the `RocketeersFeedback` global:

```html
<script src="/js/feedback.global.js"></script>
<script>
    RocketeersFeedback.init({
        key: 'the public feedback key of your environment',
        user: { identifier: 'jane@example.com', label: 'Jane Doe' },
    });
</script>
```

## Options

| Option | Type | Default | |
| --- | --- | --- | --- |
| `key` | `string` | required | The public feedback key of the environment. `init` throws without one. |
| `user` | `{ identifier, label? } \| null` | required | The signed-in user. `null` renders nothing. |
| `endpoint` | `string` | `https://api.rocketeersapp.com/v1/feedback` | Where the feedback is posted, without the key. |
| `locale` | `Locale` | from `<html lang>` | One of `bg`, `ca`, `cs`, `da`, `de`, `el`, `en`, `es`, `et`, `fi`, `fr`, `ga`, `hr`, `hu`, `is`, `it`, `lt`, `lv`, `mt`, `nl`, `no`, `pl`, `pt`, `ro`, `sk`, `sl`, `sv`, `tr` and `uk`: the official languages of the EU with Norwegian, Icelandic, Ukrainian, Turkish and Catalan. Without one the language of the page is used, with any region dropped (`pt-BR` is `pt`, `nb` and `nn` are `no`), and English for any other. Each language is a chunk of its own in the ES module build, loaded when it is needed. |
| `messages` | `Partial<Messages>` | | Your own wording for any of the texts. Placeholders such as `{count}`, `{max}`, `{number}`, `{total}`, `{name}`, `{minutes}` and `{percent}` are filled in. |
| `theme` | `'auto' \| 'light' \| 'dark'` | `'auto'` | `auto` follows the colour scheme of the system. |
| `accent` | `string` | `#c2185b` | Any CSS colour, used for the numbered pins, the outlines on the page and in the screenshots, and the main buttons. |
| `appearance` | `FeedbackAppearance` | | The look of the widget in your app: colours, font and roundness. See [Appearance](#appearance). |
| `position` | `{ right, bottom }` | right edge, 40% up | Where the tab starts, in pixels from the bottom right corner. Users can drag it, and the browser remembers where they left it. |
| `screenshot` | `boolean` | `true` | Whether a screenshot of the page is sent along. |
| `video` | `boolean` | `true` | Whether a user can record a video of the tab. Only offered where the browser can. |
| `persist` | `boolean` | `true` | Whether unsent feedback is kept in the browser (IndexedDB) across pages. `false` keeps it for the life of the page only. |
| `context` | `object \| () => object` | | What your app says about where a spot is made, such as `{ component: 'orders/show', release: '1.4.2' }`. A function is asked again for every spot, so it can follow the page in a single-page app. At most ten keys of letters, digits, dashes and underscores, each with text, a number or a boolean of 200 characters at most. Sent with each spot and shown to whoever reads the feedback. |
| `shortcut` | `string \| null` | none | A key that opens and hides the bar, such as `'Alt+Shift+F'` or `'Mod+Shift+K'` (`Mod` is ⌘ on a Mac, Ctrl elsewhere). There is none unless you name one, and it never fires while someone types in a field. |
| `onSubmitted` | `(result) => void` | | Called with `{ id, status }` once the feedback is stored. |
| `onError` | `(error) => void` | | Called with a `FeedbackError` when sending fails. |

A `FeedbackError` has a `kind` (`validation`, `forbidden`, `not_found`, `conflict`, `rate_limited`,
`server` or `network`), the HTTP `status` when there was an answer, the validation `errors` by field, and
`first()` for the first of those. The user is told what happened either way, in the panel with a
way to try again, or in a short notice when the panel is closed.

## Appearance

Out of the box the widget is quiet and neutral. With `appearance` it takes the colours, the font and the roundness
of the app it sits in:

```ts
init({
    key: 'the public feedback key of your environment',
    user,
    appearance: {
        accent: '#0f766e',
        accentInk: '#ffffff',
        surface: '#fffdf8',
        raised: '#f4efe6',
        ink: '#1c1917',
        muted: '#78716c',
        line: '#e7e0d4',
        font: "'Inter', system-ui, sans-serif",
        radius: 4,
        dark: {
            accent: '#2dd4bf',
            accentInk: '#042f2e',
            surface: '#1c1917',
        },
    },
});
```

| Key | Default | |
| --- | --- | --- |
| `accent` | `#c2185b` | The numbered pins, the outlines on the page and in the screenshots, and the main buttons. The same as the `accent` option, which it replaces when both are given. |
| `accentInk` | `#ffffff` | Text and icons on the accent colour. Change it when your accent is a light colour. |
| `surface` | `#ffffff` | The background of the bar, the panel, the note and the tab. |
| `raised` | `#f5f5f7` | The background of fields, hovered buttons and pictures inside those. |
| `ink` | `#1d1e23` | Text. |
| `muted` | `#5f6270` | Secondary text and icons. |
| `line` | `#e2e3e8` | Borders and dividers. |
| `font` | the system font | A CSS `font-family`. The widget does not load fonts: name one your page already loads. |
| `radius` | `8` | The corner radius of buttons and fields in pixels, from `0` to `24`. Larger surfaces scale along; the pins keep their shape. |
| `dark` | | The same colours for the dark theme. |

The colours at the top are for the light theme and those under `dark` for the dark one. A theme you name no
colours for keeps the widget's own, so set `theme: 'light'` when your app has no dark mode. Every colour is
any CSS colour; one the browser does not understand is ignored. The outlines in the screenshots always use the
light accent.

## Using it

- **The tab** on the edge opens a session. It shows how many spots and videos are waiting when there
  are any. Users can drag it, and the browser remembers where.
- **The bar** at the bottom stays for as long as the session is open, from page to page. It holds
  Point, Record, the spots collected so far as numbered pictures, Review and send, and Hide. Hide
  puts the tab back and keeps everything.
- **Pointing** is on when the bar opens. A click on the page marks a spot and opens a note beside it,
  named in plain words (`Button “Save”`, `Field “Email address”`), with the focus in it. <kbd>Enter</kbd>
  or Done keeps the note and goes on pointing; <kbd>Shift</kbd> <kbd>Enter</kbd> is a new line.
  Clicking something else starts the next spot, and clicking a marked element opens its note again.
  A click on an icon in a button counts as the button. <kbd>Shift</kbd>-click adds an element to the
  open spot, twenty at most. Every spot gets a screenshot of the page as it was at that moment.
- **The wizard** opens in a side panel from Review and send, at the first step, or from a picture in
  the bar, at that step. Every spot is a step with a large picture and its note, the video is a step
  with a player and a note of its own, and the last step shows all of it at a glance, with a way back
  to each step, more to add and an optional remark on the whole. Next and Back go from step to step,
  and a note can be left empty. "Draw on the screenshot" under the picture of a spot gives a pen, an
  arrow and a box to point something out on it, with undo and clear; what is drawn is burnt into the
  screenshot that is sent. "Say something about this whole page" adds a spot without an
  element. Sending, on the last step, takes words somewhere: at a spot, with the video or in the
  remark. It shows how far it has come and says thanks at the end; when the server refuses a note,
  the wizard goes back to its step.
- <kbd>Esc</kbd> closes from the inside out: the question whether to discard, the wizard, the note
  (which keeps what was written), pointing. On the page it only counts while pointing, so the page
  keeps its own use of the key otherwise. <kbd>⌘</kbd> <kbd>Enter</kbd> or <kbd>Ctrl</kbd>
  <kbd>Enter</kbd> in a note goes on: from the note beside a spot to the wizard, from one step to
  the next, and on the last step it sends. The `shortcut` you name, if any, opens and hides the bar.
- Open dropdowns and dialogs stay open while pointing, so they can be pointed at too. Nothing is ever
  lost by closing something or leaving the page; "Discard all" throws the feedback away, after asking
  when there is more than one spot or a video in it.

### Sessions

What a user collected is kept per key and user identifier in IndexedDB, and picked up again by
`init` or `setUser` on the next page. It is written on every change, removed when the feedback is
sent or discarded, and cleared when it was left for more than a day. Where IndexedDB is not
available it is kept in memory and lasts as long as the page. Whether the bar was open is kept per
tab in `sessionStorage`, so it is back right away after a page load. With `persist: false` neither
is kept.

In an app that navigates without loading a page, the widget notices `pushState`, `replaceState`,
back, forward and hash changes: the spots of the page that was left stay in the session and the note
closes. Spots made earlier on the page that is open are found again and marked.

### Video

A video needs `getDisplayMedia` and `MediaRecorder` in a secure context, which leaves out mobile
browsers; where they are missing the buttons are not there. The browser asks the user which tab to
share. A recording carries on through navigation inside a single-page app. A full page load ends
it: what was recorded until then is kept and offered again on the next page. That needs a browser
that hands the recording over as it goes, which is why WebM is recorded where the browser can
(Chrome, Edge, Firefox) and MP4 only where it cannot (Safari). A WebM gets its duration written in
before it is sent, so a player can seek in it.

## What is sent

Every request is a `POST` as `multipart/form-data`, without credentials and with no header beyond
`Accept`, so the browser sends it without a preflight. Files never ride along with the first
request; they follow in pieces.

1. `{endpoint}/{key}` makes the feedback:

    | Field | |
    | --- | --- |
    | `description` | The remark on the whole. Left out when there is none. |
    | `url`, `title` | The address and the title of the page the feedback is sent from. |
    | `user[identifier]`, `user[label]` | The signed-in user. The label is left out when there is none. |
    | `captures[n][url]`, `captures[n][title]` | The page of each spot, in the order they were made. |
    | `captures[n][viewport][width]`, `[height]` | The size of the window then. |
    | `captures[n][context][key]` | What the `context` option said when the spot was made, one field per key. Left out when there is none. |
    | `captures[n][note]` | What the user said about that spot. Left out when empty. |
    | `captures[n][elements][m][selector]`, `[label]`, `[text]` | Each element of the spot: a short CSS selector, its tag with a readable name, and the first 300 characters of its text. None for a spot about the whole page. |
    | `captures[n][screenshot]` | `1` when a screenshot of that spot follows, `0` when not. |
    | `video[duration]`, `video[type]` | Only when a video follows: its length in seconds and its type. |
    | `video[note]` | What the user said about the video. Only with a video, and left out when empty. |

    There are words in the remark or in at least one note, of a spot or of the video. The answer is `201` with `{ "data": { "id", "status" }, "upload": { "token", "chunk_bytes",
    "expires_at" } }`. Without files `upload` is `null` and that is all.

2. `{endpoint}/{key}/{id}/chunks` takes one piece of one file: `token`, `kind` (`screenshot` or
   `video`), `capture` (the index, for a screenshot), `offset`, `total` and the piece itself as
   `chunk`, no larger than `chunk_bytes`. Pieces of a file go in order, one request at a time, and
   a piece is sent again a few times when the network or the server stumbles.

3. `{endpoint}/{key}/{id}/complete` with the `token` says everything is there. Its answer,
   `{ "data": { "id", "status" } }` with `new` or `accepted`, is what `onSubmitted` gets.

A screenshot the server refuses is left out and the feedback still arrives. A video it refuses
fails the sending, and the feedback stays in the session to send again.

Nothing leaves the browser until a user sends feedback: there is no tracking and the requests carry
no cookies or other credentials. Until then the unsent feedback, screenshots and video included,
sits in the browser's own storage for that site, next to where the user dragged the tab. A
screenshot or a video shows the page as that user sees it, so it can hold whatever the page holds.
Pass `screenshot: false` or `video: false` for pages where that is not wanted.

## The key is public

The key ends up in the browser, so it is not a secret and it grants nothing but sending feedback.
Rocketeers checks where a request comes from instead: feedback is only accepted from the domains
of the environment the key belongs to, and only while feedback is turned on for it. From anywhere
else the answer is a `403`.

The identifier and label are what your page says they are. Rocketeers records them with the
feedback and does not verify them.

## Content Security Policy

- `connect-src` has to allow the endpoint, `https://api.rocketeersapp.com` by default.
- The widget itself adds no `<style>` element in current browsers, sets styles through the CSSOM
  rather than as attributes, and builds its interface node by node, so a strict `style-src` and
  Trusted Types are fine.
- The screenshot is different: drawing the page needs `'unsafe-inline'` in `style-src` and `data:`
  in `img-src`, and it does not work under `require-trusted-types-for 'script'`. Without those the
  feedback is sent without a screenshot, or with an empty one when only `data:` images are
  refused. Pass `screenshot: false` there to keep the console quiet.
- The pictures of the spots in the bar and the wizard are `blob:` images, and the player of the
  video in the wizard plays a `blob:` URL. Without `blob:` in `img-src` the pictures stay empty and
  without it in `media-src` the player does; what is sent is the same.

## Browser support

Current versions of Chrome, Edge, Firefox and Safari. The widget relies on shadow DOM,
`color-mix()`, `fetch` and, for sessions that outlive the page, IndexedDB. Recording a video is
there on desktop browsers only.

## Development

Node 22 or newer.

```bash
npm install
npm run build
npm test
npm run typecheck
npm run demo
```

`npm run demo` serves `demo/index.html` on <http://localhost:4173/demo/>, with a second page next
to it to take a session to. Give it the key and the endpoint to test against in the address:

```
http://localhost:4173/demo/?key=YOUR_KEY&endpoint=https://your-app.test/api/v1/feedback
```

The origin of the demo has to be one the environment accepts feedback from.

## License

The MIT License (MIT). See [LICENSE.md](LICENSE.md).
