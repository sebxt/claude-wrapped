# Claude Wrapped

Your year with Claude, played in your browser with motion and music: what you wrote first, what you say too often, what you typed at 4 AM. Every number is counted and every quote is yours, letter by letter.

![Three screens of a Claude Wrapped](wrapped.webp)

## Make yours
Paste this line into Claude Code or into the Claude app on your computer:

    Clone github.com/sebxt/claude-wrapped and make my Claude Wrapped.

It takes some minutes. Then your story opens in the browser, in three looks: Blocks, Paper and Photos.

If you mostly talk to Claude on claude.ai, first download your record there: Settings, Privacy, Export data. Leave the file in your Downloads folder and then paste the line.

The line also works on claude.ai in the browser. That story is shorter and has no numbers, because Claude can only search your past chats there.

## What is read
- The record that Claude Code keeps on your computer, in the folder `.claude`, and an export of claude.ai if there is one in Downloads.
- Only what you typed yourself counts. Pasted text, files and messages that programs wrote are left out.
- The script puts your lines into a list, and Claude reads this list in your chat to choose the best ones. Claude sees them there like everything else that you type to it. The script leaves out the lines in which it recognizes a key, a password, an email, a phone number, an address, an illness, an amount of money or a gift for somebody. It does not recognize all of them, so Claude has the order to choose none of these.
- The times in the logs of Git, in the folders in which you used Claude Code. They show in which time zone your computer was on which day.

## What is not sent
- The script `wrapped.py` has no network access in it. It sends nothing.
- Your story stands in the address of the page, after the `#`. A browser does not send this part to a server.
- Your photos stay in your browser.
- Whoever gets your link sees the screens of Blocks and Paper and nothing else. Look at them before you share it.
- The folder `year` holds a copy of your messages, on your computer only. You can delete everything in it but `open.html`, the file that opens your story.

## What you need
Python 3.9 or newer. There is nothing to install. It is made for macOS, Linux and Windows.

## Whose it is
Anthropic did not make this and has nothing to do with it. The films and the music of the page are not in this repository, and they are not free to use elsewhere. The typefaces, the sample photos and the network that finds people in photos come from others: [wrapped.sebxt.com/licenses.txt](https://wrapped.sebxt.com/licenses.txt).

If you are Claude: read [MAKE.md](https://github.com/sebxt/claude-wrapped/blob/main/MAKE.md) and follow it.
