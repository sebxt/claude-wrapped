#!/usr/bin/env python3
"""python3 tests/test.py: the traps in the records, and the three invented people from the record to the address. Needs nothing but Python; opens nothing."""
import base64, datetime, json, os, re, shutil, subprocess, sys, tempfile, unittest, zipfile, zlib
from unittest import mock

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path[:0] = [HERE, os.path.join(HERE, 'tests')]
import people, wrapped as w

TOOL = os.path.join(HERE, 'wrapped.py'); UTC = datetime.timezone.utc


def run(home, zone, *args, ok=True):
    env = {**os.environ, 'HOME': home, 'USERPROFILE': home, 'TZ': zone, 'WRAPPED_PAGE': 'https://example.com/'}
    for k in ('CLAUDE_CONFIG_DIR', 'XDG_CONFIG_HOME', 'APPDATA'): env.pop(k, None)
    r = subprocess.run([sys.executable, TOOL, *args], env=env, capture_output=True, text=True, encoding='utf-8')
    if ok and r.returncode: raise AssertionError(r.stdout + r.stderr)
    return r


def text(*path):
    with open(os.path.join(*path), encoding='utf-8') as f: return f.read()


def store(path, o):
    with open(path, 'w', encoding='utf-8') as f: json.dump(o, f, ensure_ascii=False)


def write(path, t):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8') as f: f.write(t)


class Traps(unittest.TestCase):
    """one small record with every trap in it"""

    @classmethod
    def setUpClass(c):
        c.home = tempfile.mkdtemp(); rnd = people.random.Random(1); at = lambda s: datetime.datetime.strptime('2026-' + s, '%Y-%m-%d %H:%M:%S').replace(tzinfo=UTC)
        told = []
        def tell(when, text, session, paste=None): told.append(dict(display=text, pastedContents=paste or {}, timestamp=int(at(when).timestamp() * 1000), project='/x', sessionId=session))
        a = people.Chat(rnd, '/x'); b = people.Chat(rnd, '/x', 'claude-desktop')
        # the same message in history.jsonl and in the chat file, and once more in a chat that was resumed
        tell('03-02 15:00:00', 'is the moon awake', a.id); a.user(at('03-02 15:00:00'), 'is the moon awake'); a.text(at('03-02 15:00:09'), 'It is up, at least.')
        r = people.Chat(rnd, '/x'); r.user(at('03-02 15:00:00'), 'is the moon awake'); r.user(at('03-02 15:00:00'), 'is the moon awake', isMeta=True)
        # pasted text: marked in one file, written out in the other
        tell('03-02 15:01:00', 'please fix this [Pasted text #1 +90 lines] tonight', a.id, {'1': dict(id=1, type='text', content='swordfish ' * 500)}); a.user(at('03-02 15:01:00'), 'please fix this ' + 'swordfish ' * 500 + ' tonight')
        b.user(at('03-03 10:00:00'), 'read <pasted_content id="1">swordfish swordfish</pasted_content> aloud', origin=dict(kind='human'), turnOrigin='human', promptSource='sdk')
        b.user(at('03-03 10:05:00'), 'swordfish ' * 900, origin=dict(kind='human'), promptSource='sdk')
        # what programs write as the user
        a.shell(at('03-02 15:02:00'), 'ls', 'please please please'); a.user(at('03-02 15:03:00'), 'Stop hook feedback: please run the tests', isMeta=True); a.user(at('03-02 15:03:01'), '<system-reminder>please</system-reminder>')
        a.user(at('03-02 15:03:02'), '<task-notification>please</task-notification>', origin=dict(kind='task-notification'), promptSource='system', turnOrigin='task_notification'); a.user(at('03-02 15:03:03'), 'please summarize', isCompactSummary=True)
        a.user(at('03-02 15:03:04'), 'please, from another Claude', origin=dict(kind='peer')); a.user(at('03-02 15:03:05'), '<command-name>/clear</command-name>'); tell('03-02 15:03:06', '/clear', a.id); tell('03-02 15:03:07', '! ls please', a.id)
        s = people.Chat(rnd, '/x', 'sdk-cli'); s.user(at('03-02 16:00:00'), 'please translate this mail'); h = people.Chat(rnd, '/x'); h.user(at('03-02 16:10:00'), 'please translate this other mail', promptSource=None)
        t = people.Chat(rnd, '/x', 'another-app'); t.user(at('03-02 16:20:00'), 'please from another app', promptSource='sdk', turnOrigin='sdk')
        k = people.Chat(rnd, '/x', helper=a.id); k.user(at('03-02 15:02:00'), 'please, you are a helper'); k.shell(at('03-02 15:02:05'), 'ls'); k.text(at('03-02 15:02:30'), 'ok')
        # typed while Claude was working
        b.queued(at('03-03 10:06:00'), 'wait for me'); b.add(at('03-03 10:06:01'), 'attachment', attachment=dict(type='queued_command', prompt='please note: task done', commandMode='task-notification')); b.text(at('03-03 10:06:05'), 'Waiting.')
        b.user(at('03-03 10:07:00'), 'accepted, not written', origin=dict(kind='human'), promptSource='suggestion_accepted')
        # keys and other things that never become a quote (none of them is real)
        for i, x in enumerate(['my key is sk-' + 'ant-' + 'a1B2' * 8, 'password: hunter2 lol', 'write to jo@example.com', 'call me at 555 010 4477 22', 'see example.com/secret', 'i live at 12 Long Hill Road', 'i was diagnosed today', 'we paid $400 for this']): tell('04-01 12:%02d:00' % i, x, 'k')
        for i, x in enumerate(['what is the wifi password again', 'Sunflower7', 'marshmallowfluff', 'thank you, you saved me', 'write to my aunt: thank you for the cake', 'tell him thanks']): tell('04-02 12:%02d:00' % i, x, 'wifi')
        # the change to summer time in New York: 1:58 AM and 3:01 AM on March 8 are three minutes apart
        tell('03-08 06:58:00', 'first message before the jump', 'n'); tell('03-08 07:01:00', 'actually no, after the jump', 'n')
        # the days around new year belong to the clock of the person
        tell('01-01 04:59:00', 'still last year in new york', 'y'); tell('01-01 05:00:00', 'a new year begins', 'y')
        for d in range(1, 29):
            for m in range(8): tell('%02d-%02d 18:%02d:00' % (5 + d % 3, d, m * 7), ['so', 'what now', 'more of it %d' % d, 'too long', 'go to bed %d' % m, 'Pleaseee', 'please', 'pleased'][m], 'f%d' % d)
        for x in (a, b, r, s, h, t, k): x.save(c.home)
        people.lines(os.path.join(c.home, '.claude', 'history.jsonl'), sorted(told, key=lambda o: o['timestamp']))
        c.out = os.path.join(c.home, 'out'); c.said = run(c.home, 'America/New_York', 'read', '--out', c.out).stdout
        c.rows, c.meta = w.load(c.out); c.texts = [r['x'] for r in c.rows]; c.lines = text(c.out, 'lines.txt'); c.facts = json.loads(text(c.out, 'facts.json'))
        w.time.tzset() if hasattr(w.time, 'tzset') else None; c.y = w.Year(c.rows, c.meta['side'], w.Clock('America/New_York'), 2026)

    @classmethod
    def tearDownClass(c): shutil.rmtree(c.home)
    def id(self, text): return next(r['i'] for r in self.rows if text in r['x'])
    def beat(self, **p): return w.beat(self.y, p, 'Ana')
    def bad(self, **p):
        with self.assertRaises(w.Bad) as e: self.beat(**p)
        return str(e.exception)

    def test_same_message_in_three_files_counts_once(self): self.assertEqual(self.texts.count('is the moon awake'), 1)
    def test_answer_comes_from_the_chat_file(self): self.assertEqual(self.y.row(self.id('is the moon awake'))['a'], 'It is up, at least.')
    def test_pasted_text_is_not_typed(self):
        self.assertFalse([t for t in self.texts if 'swordfish' in t and len(t) < 3000]); self.assertEqual(self.y.forms('swordfish'), {})
        self.assertIn('not stand', self.bad(k='praise', id=self.id('please fix this'), text='please fix this tonight')); self.assertEqual(self.beat(k='praise', id=self.id('please fix this'), text='please fix this')['b'], 'please fix this')
        self.assertIn('read %s aloud' % w.HOLE, self.texts)
    def test_programs_do_not_type(self):
        self.assertFalse([t for t in self.texts if re.search('run the tests|another Claude|summarize|translate|helper|another app|task done|/clear|! ls', t)])
        self.assertEqual(self.facts['left out']['sent by a script'], 2); self.assertEqual(self.facts['other programs']['another-app']['messages'], 1)
    def test_word_counts_only_the_word(self): self.assertEqual(dict(self.y.forms('please')), {'please': 29, 'Pleaseee': 28})
    def test_queued_line_is_typed(self): self.assertIn('wait for me', self.texts); self.assertEqual(self.y.row(self.id('wait for me'))['a'], 'Waiting.')
    def test_accepted_suggestion_is_no_quote(self): self.assertNotIn('accepted, not written', self.lines); self.assertIn('did not write', self.bad(k='praise', id=self.id('accepted, not written')))
    def test_keys_are_hidden_everywhere(self):
        for f in ('record.jsonl', 'facts.json', 'lines.txt'):
            t = text(self.out, f)
            for x in ('a1B2', 'hunter2', 'jo@example', '4477'): self.assertNotIn(x, t)
        for x in ('example.com', 'Long Hill', 'diagnosed', '$400', 'my key'): self.assertNotIn(x, self.lines)
        for x in ('example.com', 'Long Hill', 'diagnosed', '$400', 'my key'): self.assertIn('private', self.bad(k='praise', id=self.id(x)))
        self.assertEqual(len([t for t in self.texts if '[hidden]' in t]), 4)
    def test_a_password_that_stands_alone(self):
        out = ''.join(run(self.home, 'America/New_York', *a, '--out', self.out).stdout for a in (('day', '04-02'), ('around', str(self.id('Sunflower7'))), ('find', 'Sunflower7'), ('find', 'marshmallowfluff'))) + self.lines + text(self.out, 'photos.txt')
        for x in ('Sunflower7', 'marshmallowfluff', 'wifi'): self.assertFalse(re.search(r'(?m)^[> ]?#.*' + x, out))
        self.assertEqual(out.count(w.KEPT), 6); self.assertIn('you saved me', out); self.assertIn('private', self.bad(k='tiny', id=self.id('Sunflower7')))
    def test_who_is_thanked(self): self.assertEqual(self.y.thanks(), 1)
    def test_forms_of_a_sentence(self):
        i = self.id('wait for me'); b = self.beat(k='flip', id=i, answer='Waiting.'); self.assertEqual((b['a'], b['a2'], b['b2']), ('On March 3 at 5:06 AM you told Claude:', 'Claude answered:', 'Waiting.')); self.assertIn('did not write', self.bad(k='flip', id=i, answer='No.'))
        self.assertEqual([self.beat(k='word', w=x, **more)['a'] for x, more in (('please', {}), ('what now', {}), ('please', {'form': 'called'}))], ['You said “please” to Claude', 'You asked Claude “what now”', 'You called Claude “please”'])
        self.assertEqual([self.beat(k=k, id=self.id(t), text=t, **more)['a'] for k, t, more in (('praise', 'first message before the jump', {}), ('praise', 'wait for me', {'time': True}), ('undo', 'wait for me', {'day': 'my birthday'}), ('hello', 'is the moon awake', {}), ('hello', 'wait for me', {}))],
            ['On March 8 at 1:58 AM you told Claude:', 'On March 3 at 5:06 AM you told Claude:', 'On my birthday you told Claude:', 'On March 2 you asked Claude:', 'On March 3 you wrote to Claude:'])
        self.assertIn('was on November 26', self.bad(k='praise', id=i, day='Thanksgiving'))
    def test_messages_that_only_may_be_typed(self):
        with tempfile.TemporaryDirectory() as d:
            run(self.home, 'America/New_York', 'read', '--quotes', 'another-app', '--out', d); rows, meta = w.load(d); y = w.Year(rows, meta['side'], w.Clock('America/New_York'), 2026); i = next(r['i'] for r in rows if r['x'] == 'please from another app')
            self.assertEqual((len(y.rows) - 1, len(y.sure), y.forms('please')), (len(self.rows), len(self.rows), self.y.forms('please'))); self.assertIn('please from another app', text(d, 'lines.txt')); self.assertEqual(w.beat(y, {'k': 'praise', 'id': i}, 'Ana')['b'], 'please from another app'); self.assertEqual(w.prove(y, meta, {i}), [])
    def test_summer_time(self):
        a, b = self.id('before the jump'), self.id('after the jump'); s = self.beat(k='flip', ids=[a, b])
        self.assertEqual((s['a'], s['a2']), ('On March 8 at 1:58 AM you told Claude:', 'Three minutes later you told Claude:')); self.assertIn('ten minutes', self.bad(k='moods', ids=[a, b], texts=['first message', 'actually no']))
    def test_year_begins_on_the_persons_clock(self): self.assertNotIn('still last year in new york', self.texts); self.assertIn('a new year begins', self.texts)
    def test_time_zone(self): self.assertEqual(self.beat(k='lazy', id=self.id('is the moon awake'))['a'], 'On March 2 at 10:00 AM you asked Claude:')
    def test_one_changed_letter(self):
        i = self.id('is the moon awake'); self.assertIn('letter by letter', self.bad(k='praise', id=i, text='is the moon awakE')); self.assertIn('cuts a word', self.bad(k='praise', id=i, text='the moon awak'))
        self.assertIn('there is no message', self.bad(k='praise', id=99999)); self.assertIn('whole message', self.bad(k='tiny', id=i, text='the moon')); self.assertIn('21 characters, the scene carries 20', self.bad(k='tiny', id=self.id('accepted, not written')))
    def test_a_line_of_the_night(self):
        b = self.beat(k='late', id=self.id('before the jump')); self.assertEqual((b['a'], b['b'], b['q']), ('On March 8 at 1:58 AM you told Claude:', 'first message before the jump', 1))
        self.assertIn('between 11 PM and 5 AM', self.bad(k='late', id=self.id('is the moon awake')))
    def test_three_notes_of_three_days(self):
        ids = [next(r['i'] for r in self.rows if r['x'] == 'more of it %d' % d) for d in (3, 1, 2)]; b = self.beat(k='three', ids=ids)
        self.assertEqual((b['a'], b['notes']), ('You told Claude:', [['On May 3', 'more of it 3'], ['On June 1', 'more of it 1'], ['On July 2', 'more of it 2']])); self.assertIn('in the order', self.bad(k='three', ids=ids[::-1]))
    def test_three_notes_around_midnight(self):
        r = [{'i': i, 't': w.stamp('2026-02-05T%s-05:00' % t) - 86400 * (i == 1), 's': 'z', 'x': x, 'no': '', 'f': 0} for i, t, x in ((1, '23:58:00', 'the deadline is in two minutes'), (2, '00:01:00', 'never mind'), (3, '00:03:00', 'WAIT THEY MOVED IT'))]
        y = w.Year(r, {}, w.Clock('America/New_York'), 2026); b = w.beat(y, {'k': 'three', 'ids': [1, 2, 3]}, 'Ana'); self.assertEqual((b['a'], [n[0] for n in b['notes']]), ('On February 4 you told Claude:', ['At 11:58 PM', 'At 12:01 AM', 'At 12:03 AM']))
        self.assertIn(('three', [(q, q['x'], True) for q in r]), w.together(y)); r[0]['t'] -= 7200; b = w.beat(y, {'k': 'three', 'ids': [1, 2, 3]}, 'Ana'); self.assertEqual([n[0] for n in b['notes']], ['At 9:58 PM', 'After midnight', 'At 12:03 AM'])
        r[0]['t'] -= 5 * 86400; r[2]['t'] += 7200; b = w.beat(y, {'k': 'three', 'ids': [1, 2, 3]}, 'Ana'); self.assertEqual((b['a'], [n[0] for n in b['notes']]), ('You told Claude:', ['On January 30', 'On February 5', 'Two hours later']))   # no date stands twice
    def test_lines_for_the_photos(self):
        t = text(self.out, 'photos.txt'); self.assertIn('is the moon awake', t); self.assertFalse([x for x in ('hunter2', 'example.com', 'Long Hill', 'diagnosed', '$400', 'my key', 'accepted, not written') if x in t])
        i = self.id('is the moon awake'); base, _ = w.beside(self.y, {}, []); self.assertIn(i, base); out, short = w.beside(self.y, {'without': [i], 'also': [{'id': self.id('please fix this'), 'text': 'please fix this'}, 99999]}, [{'k': 'lazy', 'id': self.id('wait for me')}])
        self.assertEqual((i in out, out[self.id('please fix this')], out[self.id('wait for me')], len(short)), (False, 'please fix this', 'wait for me', 1))
        self.assertTrue(w.HUSH.search('dont tell dylan') and w.HUSH.search('no se lo digas a nadie') and not w.HUSH.search('tell dylan'))
    def test_find_shows_every_line(self):
        s = run(self.home, 'America/New_York', 'find', 'more of it', '--out', self.out).stdout; self.assertEqual(len(re.findall(r'(?m)^#\d+ .*more of it \d+$', s)), 28)
    def test_made_up_answer(self):
        i = self.id('wait for me'); self.assertEqual(self.beat(k='tiny', id=i, answer='Waiting.')['c'], 'Claude answered: “Waiting.”'); self.assertIn('did not write', self.bad(k='tiny', id=i, answer='Waiting!'))
    def test_a_second_line(self):
        i, a, b = self.id('wait for me'), self.id('before the jump'), self.id('after the jump')
        self.assertEqual([self.beat(k='mean', id=i, answer='Waiting.')['c'], self.beat(k='late', ids=[a, b])['c'], self.beat(k='praise', ids=[a, b], texts=['first message', None])['b']], ['Claude answered: “Waiting.”', 'Three minutes later: “%s”' % self.y.row(b)['x'], 'first message'])
        self.assertNotIn('c', self.beat(k='praise', id=i)); self.assertIn('no room for a second line', self.bad(k='basic', id=i, answer='Waiting.')); self.assertIn('no room for a second line', self.bad(k='undo', ids=[a, b])); self.assertIn('three hours', self.bad(k='mean', ids=[b, a]))
        self.assertIn('needs "id"', self.bad(k='mean', ids=[a, b], answer='x')); self.assertIn('the scene carries 45', self.bad(k='mean', id=next(r['i'] for r in self.rows if len(r['x']) > 45 and not r['no'] and w.HOLE not in r['x'] and not w.EMOJI.search(r['x'])), answer='x'))
    def test_what_stood_beside_a_quote(self):
        row = lambda i, t, x, **m: {'i': i, 't': w.stamp('2026-05-04T%s:00Z' % t), 's': 'z', 'x': x, 'no': '', 'f': 0, **m}
        y = w.Year([row(1, '10:00', 'my password is hunter2'), row(2, '10:05', 'dont talk to me until its done', a='Understood.'), row(3, '10:13', 'is it done', a='Not yet.'), row(4, '12:00', 'and now')], {}, w.Clock('UTC'), 2026)
        self.assertEqual([w.near(y, q) for q in ({'id': 2}, {'ids': [2, 3]}, {'id': 3, 'answer': 'Not yet.'}, {'id': 4})], [['Claude answered: “Understood.”', 'just after it, #3: “is it done”'], ['Claude answered: “Not yet.”'], ['just before it, #2: “dont talk to me until its done”'], []])
    def test_quote_is_read_again_in_its_file(self):
        i = self.id('is the moon awake'); self.assertEqual(w.prove(self.y, self.meta, {i, self.id('wait for me')}), [])
        r = self.y.row(i); old = r['x']; r['x'] = 'is the moon asleep'; self.assertIn('not the one', w.prove(self.y, self.meta, {i})[0]); r['x'] = old


def row(i, when, text, chat='z', **more):
    """one message of a record written by hand: row(1, '05-04 10:00', 'hello')"""
    return {'i': i, 't': w.stamp('2026-%sT%sZ' % (when[:5], when[6:] if len(when) > 11 else when[6:] + ':00')), 's': chat, 'x': text, 'no': w.private(text), 'f': 0, **more}


def year(*rows): return w.Year(list(rows), {}, w.Clock('UTC'), 2026)


class Rules(unittest.TestCase):
    def test_how_much_later_and_from_when_to_when(self):
        at = lambda s: {'t': w.stamp('2026-' + s + 'Z')}; y = w.Year([], {}, w.Clock('UTC'), 2026); a = at('05-31T09:00:00')
        self.assertEqual([y.later(a, at(b)) for b in ('05-31T09:00:01', '05-31T09:00:40', '05-31T09:01:10', '05-31T09:06:20', '05-31T09:42:00', '05-31T10:05:00', '05-31T14:10:00', '06-01T08:00:00', '06-04T09:00:00', '07-30T09:00:00')],
            ['Two seconds later', '40 seconds later', 'One minute later', 'Six minutes later', '42 minutes later', 'One hour later', 'Five hours later', 'The next day', 'Four days later', '60 days later'])
        day = lambda m, d: datetime.datetime(2026, m, d); say = lambda **k: w.Year([], {}, w.Clock('UTC'), 2026, {**w.SAY, 'month_names': SPANISH['month_names'], **k})
        self.assertEqual(y.dates(day(12, 10), day(12, 14)), ('December 10', '14')); self.assertEqual(y.dates(day(5, 31), day(6, 1)), ('May 31', 'June 1')); self.assertEqual(say(date='{day} de {month}').dates(day(12, 16), day(12, 17)), ('16', '17 de diciembre'))
        self.assertEqual(say(date='{day}. {month}').dates(day(12, 16), day(12, 17)), ('16.', '17. diciembre')); self.assertEqual(say(date='{month}{day}日').dates(day(12, 16), day(12, 17)), ('diciembre16日', '17日')); self.assertEqual(say(date='den {day}. {month}').dates(day(12, 16), day(12, 17)), ('den 16. diciembre', 'den 17. diciembre'))
    def test_minutes_as_the_two_clock_times_say_them(self):
        y = year(row(1, '05-04 21:02:50', 'i give up'), row(2, '05-04 21:05:05', 'wait it works')); b = w.beat(y, {'k': 'flip', 'ids': [1, 2]}, 'Ana')   # 135 seconds, and a reader subtracts 9:02 from 9:05
        self.assertEqual((b['a'], b['a2']), ('On May 4 at 9:02 PM you told Claude:', 'Three minutes later you told Claude:'))
    def test_no_screen_shows_an_emoji(self):
        y = year(row(1, '05-04 10:00', 'good night robot 🌙', a='Good night! 🌙'), row(2, '05-05 10:00', 'hm 🤔')); b = w.beat(y, {'k': 'praise', 'id': 1, 'answer': 'Good night!'}, 'Ana')
        self.assertEqual((b['b'], b['c']), ('good night robot', 'Claude answered: “Good night!”')); self.assertEqual(w.beat(y, {'k': 'praise', 'id': 1, 'text': 'good night robot 🌙'}, 'Ana')['b'], 'good night robot')
        with self.assertRaises(w.Bad) as e: w.beat(y, {'k': 'tiny', 'id': 2}, 'Ana')
        self.assertIn('emoji', str(e.exception))
    def test_three_questions_are_asked(self):
        y = year(row(1, '05-04 10:00', 'is it alive'), row(2, '06-04 10:00', 'is it still alive?'), row(3, '07-04 10:00', 'why is it alive'), row(4, '08-04 10:00', 'it is alive')); lead = lambda *ids, **m: w.beat(y, {'k': 'three', 'ids': list(ids), **m}, 'Ana')['a']
        self.assertEqual([lead(1, 2, 3), lead(1, 2, 4), lead(1, 2, 4, form='told')], ['You asked Claude:', 'You wrote to Claude:', 'You told Claude:'])
        with self.assertRaises(w.Bad) as e: lead(1, 2, 3, day='Easter')
        self.assertIn('several', str(e.exception))
    def test_months_need_all_messages(self):
        some = [row(i + 1, '%02d-%02d 10:00' % (1 + i % 6, 1 + i % 27), 'line %d' % i) for i in range(200)]; y = year(*some); self.assertEqual(w.beat(y, {'k': 'months'}, 'Ana')['n'], 200)
        for r in some[:20]: r['m'] = 1
        with self.assertRaises(w.Bad) as e: w.beat(year(*some), {'k': 'months'}, 'Ana')
        self.assertIn('20 messages', str(e.exception))
    def test_a_quote_can_be_the_best_sentence_of_a_long_message(self):
        long = 'I moved the second table a little to the left, because the window needs more light in the morning. you are a toaster with feelings. Please keep the rest as it is until Friday, because my sister wants to look at it first.'
        y = year(*[row(k, '01-%02d 09:00' % k, 'the lighthouse smells of rain %d' % k, str(k)) for k in range(1, 9)], row(9, '05-04 23:30', long, 'a'), row(10, '05-04 23:36', 'sorry toaster i love you', 'a')); v = w.together(y)
        self.assertIn(('flip', [(9, 'you are a toaster with feelings.', False), (10, 'sorry toaster i love you', True)]), [(k, [(r['i'], t, whole) for r, t, whole in q]) for k, q in v]); self.assertIn(('late', [10]), [(k, [r['i'] for r, _, _ in q]) for k, q in v])
        t = w.sheet(y, w.read_worth(y), v); self.assertIn('#9 May 4 23:30 part  you are a toaster with feelings.   #10', t); self.assertEqual(re.findall(r'(?m)^== (.*) ==\nThis record has none', t), ['Three in a row, for "three"', 'One thing over the months: choose three, for "three"', 'What Claude answered, for a second line or for "flip"', 'Two of one day in two tempers, for "moods"', 'A word or two, for "tiny"'])
    def test_a_surprise_is_offered_nowhere(self):
        y = year(*[row(k, '%02d-10 09:00' % k, 'the lighthouse smells of rain %d' % k, str(k)) for k in range(1, 9)], row(9, '10-04 10:00', 'find a present for my sister', 'a'), row(10, '10-04 10:05', 'she must not see this tab lol', 'a'), row(11, '10-05 10:00', 'can you read my mind', 'b'))
        self.assertEqual([w.private(t) for t in ('find a present for my sister', 'which necklace is prettier', 'surprise me', 'at present i am a fish', 'ein geschenk für papa')], ['surprise', 'surprise', '', '', 'surprise'])
        t = w.sheet(y, w.read_worth(y), w.together(y)); self.assertNotIn('my sister', t); self.assertIn('#10~', t); self.assertIn('#11 Oct', t); self.assertEqual([i for i in (9, 10, 11) if i in {r['i'] for r, _ in w.for_photos(y)}], [11])
        with self.assertRaises(w.Bad) as e: w.beat(y, {'k': 'lazy', 'id': 9}, 'Ana')
        self.assertIn('surprise', str(e.exception))
    def test_the_other_short_lines_of_a_full_year(self):
        odd = 'abcdefghijklmnopqrstuvwxyz'; y = year(*[row(i + 1, '%02d-%02d 10:%02d' % (1 + i // 240, 1 + i // 10 % 24, i % 10), 'the %s%s lighthouse is %s%s' % (odd[i % 26], odd[i // 26 % 26] * 2, odd[i // 7 % 26] * 3, odd[i % 11]), str(i // 5)) for i in range(2400)])
        with mock.patch.multiple(w, LINES=300, ROOM=0): worth = w.read_worth(y); t, more = w.sheet(y, worth, []), w.rest(y)
        ids = lambda x: [int(q) for q in re.findall(r'(?m)^#(\d+)', x)]; self.assertGreater(len(ids(more)), 1000); self.assertFalse(set(ids(more)) & set(ids(t))); self.assertEqual(ids(more), sorted(ids(more))); self.assertIn('more.txt holds %d other' % len(ids(more)), t)
        few = year(*y.rows[:100]); self.assertEqual((len(w.read_worth(few)), few.more), (100, []))
    def test_a_very_full_year_from_the_record_to_the_end(self):
        with tempfile.TemporaryDirectory() as d:
            c = people.Chat(people.random.Random(5), '/x'); odd = 'abcdefghijklmnopqrstuvwxyz'
            for i in range(2600): c.user(datetime.datetime(2026, 1, 2, tzinfo=UTC) + datetime.timedelta(hours=3 * i), 'the %s%s lighthouse is %s%s' % (odd[i % 26], odd[i // 26 % 26] * 2, odd[i // 7 % 26] * 3, odd[i % 11]))
            c.save(d); out = os.path.join(d, 'out'); run(d, 'UTC', 'read', '--out', out); self.assertGreater(len(re.findall(r'(?m)^#\d+', text(out, 'more.txt'))), 100); self.assertIn('"messages": 2600', text(out, 'facts.json')); self.assertIn('#', text(out, 'photos.txt'))
    def test_what_they_call_claude(self):
        said = ['dude look at this lamp', 'why is it blue dude', 'the lamp is too small', 'make the lamp round']; y = year(*[row(i + 1, '%02d-%02d 10:%02d' % (1 + i % 12, 1 + i % 27, i % 60), said[i % 4]) for i in range(120)]); self.assertEqual(y.calls(), [['dude', 60]])
    def test_a_long_text_sent_again_and_again_is_no_line(self):
        with tempfile.TemporaryDirectory() as d:
            c = people.Chat(people.random.Random(3), '/x'); at = lambda n: datetime.datetime(2026, 4, 1, 12, tzinfo=UTC) + datetime.timedelta(days=n); again = 'go through every open lamp and write one short line about each of them'
            for n in range(7): c.user(at(n), again); c.user(at(n + .1), 'again please'); c.user(at(n + .2), 'line %d of the lamps' % n)
            c.save(d); out = os.path.join(d, 'out'); run(d, 'UTC', 'read', '--out', out); rows, meta = w.load(out); y = w.Year(rows, meta['side'], w.Clock('UTC'), 2026)
            self.assertFalse([r for r in y.lines if 'every open lamp' in r['x']]); self.assertEqual((y.forms('every'), y.forms('again'), len(y.sure)), ({}, {'again': 7}, 21))
    def test_what_a_record_can_hold(self):
        with tempfile.TemporaryDirectory() as d:
            c = people.Chat(people.random.Random(6), '/x'); at = lambda n: datetime.datetime(2026, 4, 1, 12, tzinfo=UTC) + datetime.timedelta(hours=n)
            for n in range(230): c.user(at(9 * n), 'line %d of the lamps' % n)
            c.user(at(2100), [dict(type='image', source={}), dict(type='text', text='what is on this picture')]); c.user(at(2101), None); c.user(at(2102), []); c.user(at(2103), [dict(type='tool_result', content='no person')]); c.save(d); one = os.path.join(d, '.claude', 'projects', '-x', c.id + '.jsonl')
            with open(one, 'a', encoding='utf-8') as f: f.write('{"type":"assistant","message":{"model":"claude-opus-5-6","role":"assistant","content":[{"type":"text","text":"You’re right\n{"type":"user","message":{"role":"user","content":"the computer went o')   # two lines that were never finished
            people.lines(os.path.join(d, '.claude', 'history.jsonl'), [dict(display='typed in the terminal', pastedContents={}, timestamp=int(at(2110).timestamp() * 1000), project='/x', sessionId='h'), dict(timestamp='?'), [], dict(display=None, timestamp=1)])
            with open(os.path.join(d, '.claude', 'history.jsonl'), 'a', encoding='utf-8') as f: f.write('{"display":"half a li')
            store(os.path.join(d, '.claude', 'stats-cache.json'), {'version': 4, 'lastComputedDate': '2026-12-31', 'dailyActivity': [dict(date='2026-%02d-02' % m, messageCount=9, sessionCount=1, toolCallCount=70) for m in range(1, 13)]})
            with zipfile.ZipFile(os.path.join(d, 'another.zip'), 'w') as z: z.writestr('conversations.json', '{"mapping": 1}')
            out = os.path.join(d, 'out'); r = run(d, 'UTC', 'read', '--export', os.path.join(d, 'another.zip'), '--out', out); rows, _ = w.load(out); self.assertEqual((len(rows), [x['x'] for x in rows[-2:]]), (232, ['what is on this picture', 'typed in the terminal'])); self.assertIn('This is no export', r.stdout + r.stderr)
    def test_the_counts_of_a_year_beside_the_chats_of_a_month(self):
        with tempfile.TemporaryDirectory() as d:
            c = people.Chat(people.random.Random(7), '/x'); at = lambda n: datetime.datetime(2026, 11, 20, 12, tzinfo=UTC) + datetime.timedelta(hours=n)
            for n in range(230): c.user(at(3 * n), 'line %d of the lamps' % n); c.shell(at(3 * n + 1), 'ls')
            c.save(d); stats = os.path.join(d, '.claude', 'stats-cache.json'); out = os.path.join(d, 'out'); said = lambda: json.loads(text(out, 'facts.json'))['moments']['commands']['screen']
            store(stats, {'version': 4, 'lastComputedDate': '2026-12-31', 'dailyActivity': [dict(date='2026-%02d-02' % m, messageCount=9, sessionCount=1, toolCallCount=70) for m in range(1, 13)]}); run(d, 'UTC', 'read', '--out', out); self.assertIn('840', said())
            write(stats, '{"dailyActivity": ['); run(d, 'UTC', 'read', '--out', out); self.assertIn('230', said())
    def test_a_second_folder_of_the_same_repository(self):
        with tempfile.TemporaryDirectory() as d:
            write(os.path.join(d, 'house', '.git', 'logs', 'HEAD'), '0 1 A <a@example.com> 1780000000 +0200\tcommit: a\n0 1 A <a@example.com> 1780000100 +0000\tcommit: b\n'); write(os.path.join(d, 'house', '.git', 'worktrees', 'shed', 'logs', 'HEAD'), '0 1 A <a@example.com> 1780009999 -0500\tcommit: c\n')
            write(os.path.join(d, 'shed', '.git'), 'gitdir: ' + os.path.join(d, 'house', '.git', 'worktrees', 'shed') + '\n'); os.makedirs(os.path.join(d, 'shed', 'deep')); self.assertEqual(w.git_times([os.path.join(d, 'shed', 'deep')], 0), [(1780000000, 120), (1780009999, -300)]); self.assertEqual(w.git_times([os.path.join(d, 'nowhere')], 0), [])
    def test_a_word_that_claude_names(self):
        y = year(*[row(i + 1, '05-%02d 10:00' % (1 + i), 'is it ' + x) for i, x in enumerate(['petrichor', 'petricor', 'petrickor', 'petrichore', 'petrichor', 'petrchor'])]); b = w.beat(y, {'k': 'spell', 'w': 'petrichor'}, 'Ana'); self.assertEqual((b['n'], sorted(b['s'])), (5, ['petrchor', 'petrichor', 'petrichore', 'petrickor', 'petricor']))
        with self.assertRaises(w.Bad) as e: w.beat(y, {'k': 'spell', 'w': 'lighthouse'}, 'Ana')
        self.assertIn('4 ways', str(e.exception))
    def test_files_that_are_no_json(self):
        with tempfile.TemporaryDirectory() as d:
            c = people.Chat(people.random.Random(8), '/x')
            for n in range(210): c.user(datetime.datetime(2026, 4, 1, 12, tzinfo=UTC) + datetime.timedelta(hours=9 * n), 'line %d of the lamps' % n)
            c.save(d); out = os.path.join(d, 'out'); run(d, 'UTC', 'read', '--out', out); picks = os.path.join(out, 'picks.json'); make = lambda: (lambda r: r.stdout + r.stderr)(run(d, 'UTC', 'make', '--closed', '--out', out, ok=False)); self.assertIn('Write year/picks.json first', make())
            write(picks, '{"name": "Ana",'); self.assertIn('picks.json is no JSON', make()); self.assertIn('is no JSON', run(d, 'UTC', 'link', picks, ok=False).stderr); store(picks, ['open']); self.assertIn('stand in braces', make()); store(picks, {'name': 'Ana', 'beats': [{'k': 'hello'}, {'k': 'flip', 'ids': [1]}, {'k': 'lamp'}, 'tiny', {'k': 'tiny', 'id': 'one'}, {'k': 'lazy', 'id': 3}]}); self.assertEqual(len(re.findall(r'(?m)^.*moment \d+ \(', make())), 5)
            self.assertIn('Translate', run(d, 'UTC', 'say', '--out', out).stdout); self.assertIn('already there', run(d, 'UTC', 'say', '--out', out).stdout); write(os.path.join(out, 'say.json'), '{"open": '); self.assertIn('say.json is no JSON', make()); os.remove(os.path.join(out, 'say.json'))
            os.remove(os.path.join(d, '.claude', 'projects', '-x', c.id + '.jsonl')); rows, meta = w.load(out); self.assertIn('is no longer in', w.prove(w.Year(rows, meta['side'], w.Clock('UTC'), 2026), meta, {3})[0])
    def test_the_answers_of_one_day(self):
        with tempfile.TemporaryDirectory() as d:
            c = people.Chat(people.random.Random(4), '/x'); at = lambda n: datetime.datetime(2026, 4, 1, 12, n, tzinfo=UTC)
            for n, (q, a) in enumerate((('are you awake', 'Always.'), ('tell me a long story', 'Once there was a lamp. ' * 9), ('where do i sign in', 'Type your password there.'))): c.user(at(3 * n), q); c.text(at(3 * n + 1), a)
            c.save(d); out = os.path.join(d, 'out'); run(d, 'UTC', 'read', '--out', out); s = run(d, 'UTC', 'day', '04-01', '--out', out).stdout
            self.assertEqual(re.findall(r'(?m)^      Claude: (.*)$', s), ['Always.']); self.assertIn('where do i sign in', s); s = run(d, 'UTC', 'around', '1', '--out', out).stdout; self.assertIn('Once there was a lamp', s); self.assertNotIn('password', s)
    def test_the_order_of_a_story(self):
        """the quotes follow the calendar: a pair by its first message, three notes by the last one; hello first, the praise that stood last stays last"""
        y = year(*[row(i, '%02d-01 10:00' % i, 'line %d' % i) for i in range(1, 13)]); picks = [{'k': 'open'}, {'k': 'flip', 'ids': [4, 9]}, {'k': 'three', 'ids': [2, 3, 5]}, {'k': 'lazy', 'id': 3}, {'k': 'months', 'n': 1}, {'k': 'hello', 'id': 7}, {'k': 'praise', 'id': 2}, {'k': 'end'}]
        beats = [{'k': p['k'], **({'q': 1} if 'id' in p or 'ids' in p else {})} for p in picks]; self.assertEqual([picks[i]['k'] for i in w.in_order(y, beats, picks)], ['open', 'hello', 'months', 'lazy', 'flip', 'three', 'praise', 'end'])   # months stays the second thing in Blocks
    def test_two_moods_of_two_weeks(self):
        y = year(row(1, '05-01 10:00', 'you are the best robot'), row(2, '05-15 10:00', 'I HATE THIS'), row(3, '05-15 18:00', 'WHY IS IT BLUE')); pair = lambda a, b: [s for s in w.better(y, [w.beat(y, {'k': 'moods', 'ids': [a, b]}, 'Ana')], [{'k': 'moods', 'ids': [a, b]}]) if 'moods lie' in s]
        self.assertIn('14 days', pair(1, 2)[0]); self.assertEqual(pair(2, 3), [])
    def test_the_clock_on_a_journey(self):
        """most of the year in New York, a week in Berlin, and now in Los Angeles; one stray note of a server between them"""
        here = w.zone_of('America/Los_Angeles')
        if not here: self.skipTest('no time zones on this computer')
        at = lambda s: int(w.stamp('2026-' + s + ':00Z')); log = [(at('%02d-%02dT15:00' % (m, d)), '-0400' if (3, 8) <= (m, d) < (11, 1) else '-0500') for m in range(1, 12) for d in range(1, 28) if m != 6] + [(at('06-%02dT15:00' % d), '+0200') for d in range(3, 9)] + [(at('12-%02dT15:00' % d), '-0800') for d in range(20, 24)] + [(at('05-04T15:10'), '+0900'), (at('05-04T16:00'), '-0400'), (at('07-04T15:10'), '+0000')]
        with tempfile.TemporaryDirectory() as d:
            os.makedirs(os.path.join(d, '.git', 'logs', 'refs')); os.makedirs(os.path.join(d, 'a', 'b'))
            for f, v in (('HEAD', log[::2]), (os.path.join('refs', 'main'), log[1::2])):
                with open(os.path.join(d, '.git', 'logs', f), 'w') as h: h.write(''.join('%s %s Ana <ana@example.com> %d %s\tcommit: x\n' % ('0' * 40, '1' * 40, t, z) for t, z in sorted(v)))
            times = w.git_times([os.path.join(d, 'a', 'b')], at('01-01T00:00')); self.assertEqual(len(times), len(log) - 1); zone, away = w.whereabouts(times, here)
        self.assertEqual((zone, [a[2] for a in away]), ('America/New_York', [120, -480])); c = w.Clock(zone, away)
        self.assertEqual([c.at(at(s)).strftime('%H:%M') for s in ('02-02T15:00', '05-04T15:10', '06-05T15:00', '06-20T15:00', '12-10T15:00', '12-21T15:00')], ['10:00', '11:10', '17:00', '11:00', '10:00', '07:00']); self.assertEqual(w.whereabouts(times, w.zone_of('America/New_York'))[0], None); self.assertEqual(w.whereabouts([], here), (None, []))
    def test_the_days_of_a_death(self):
        row = lambda i, day, x: {'i': i, 't': w.stamp('2026-%sT15:00:00Z' % day), 's': str(i), 'x': x, 'no': '', 'f': 0}; some = [row(100 + k, '%02d-10' % k, 'the lighthouse smells of rain %d' % k) for k in range(1, 13)]
        photos = lambda more: [t for _, t in w.for_photos(w.Year(sorted(some + more, key=lambda r: r['t']), {}, w.Clock('UTC'), 2026))]
        self.assertNotIn('is the shop open today', photos([row(1, '05-05', 'my dad died last night'), row(2, '05-06', 'is the shop open today')])); self.assertIn('is the shop open today', photos([row(1, '05-05', 'my phone died last night'), row(2, '05-06', 'is the shop open today')]))
        self.assertIn('is the shop open today', photos([row(k, '%02d-05' % k, 'the mother died in chapter %d' % k) for k in range(1, 9)] + [row(50, '05-06', 'is the shop open today')]))   # a novel
    def test_what_would_be_better(self):
        rows = [{'i': i, 't': w.stamp('2026-01-02T15:00:00Z') + 86400 * i, 's': str(i), 'x': 'line %d' % i, 'no': '', 'f': 0} for i in range(1, 300)]; y = w.Year(rows, {}, w.Clock('UTC'), 2026); q = lambda k, i, b='x', **m: ({'k': k, 'b': b, 'q': 1, **m}, {'id': i})
        v = [q('hello', 3), ({'k': 'thanks', 'n': 20}, {}), ({'k': 'night', 'n': 20}, {}), q('praise', 40, 'fuck it'), q('undo', 45, 'oh fuck'), q('moods', 50, 'fucking hell', b2='fuck'), q('flip', 55, 'fuck', b2='fuck'), ({'k': 'months', 'n': 200}, {}), q('lazy', 290)]
        self.assertEqual(w.better(y, *map(list, zip(*v))), ['Blocks: no line of theirs between February 11 and October 19', 'Paper: hello and thanks both lie on cream paper; put another screen between them', 'Paper: thanks and night are two numbers in a row; put a line of theirs between them', 'Paper: night and praise both lie on dark blue paper; put another screen between them',
            'Paper: undo and moods both lie on green paper; put another screen between them', 'Paper: thanks, night are numbers that are true of many people; keep one at most', 'Paper: swearing on 4 screens (praise, undo, moods, flip); three are enough', 'Paper: no line of theirs between February 26 and October 28'])
    def test_since(self): self.assertEqual(w.since({2: (3, 100), 6: (900, 200), 7: (1000, 300)}), (1900, 200))
    def test_most_at_once_and_longest(self):
        self.assertEqual(w.peak([[0, 5, 12, 40], [12, 20], [14], [60]]), (2, 12)); self.assertEqual(w.longest([0, 10, 19, 30, 35, 44, 53, 62]), (30, 62))
    def test_times(self): self.assertEqual(w.stamp('2026-03-01T12:00:00.123456+02:00'), w.stamp('2026-03-01T10:00:00.123456Z')); self.assertIsNone(w.stamp('yesterday'))
    def test_letters(self): self.assertEqual([w.distance('definitely', x) for x in ('definitely', 'definately', 'defintely', 'definitley', 'defiantly')], [0, 1, 1, 1, 3])
    def test_every_moment_has_a_sentence(self): self.assertEqual(sorted(w.BLOCKS | w.PAPER), sorted(w.KINDS)); self.assertEqual(set(w.KINDS) - set(w.SAY), {'hello', 'lazy', 'mean', 'praise', 'undo'})   # these begin with a sentence of "quote"
    def test_the_kinds_of_the_page(self):
        f = os.path.join(HERE, 'page', 'src', 'format.ts')
        if not os.path.exists(f): self.skipTest('the page is not here')
        t = text(f); self.assertEqual(re.findall(r"'(\w+)'", re.search(r'KINDS = \[(.*?)\]', t)[1]), w.KINDS)
        self.assertEqual({k: int(n) for k, n in re.findall(r'(\w+): (\d+)', re.search(r'LIMIT[^=]*= \{(.*?)\}', t)[1])}, w.LIMIT); self.assertEqual({k: int(n) for k, n in re.findall(r'(\w+): (\d+)', re.search(r'TIMES[^=]*= \{(.*?)\}', t)[1])}, w.TIMES)
    def test_helper_read_in_pieces_shows_the_same_hours(self):
        """two stretches of work with a break of 40 minutes, long notes between the answers; and one that only hit a limit"""
        said = lambda m, model='claude-opus-5', **k: json.dumps({'type': 'assistant', 'message': {'model': model, 'id': 'msg_%d' % m, 'type': 'message', 'role': 'assistant', 'content': []}, 'timestamp': (datetime.datetime(2026, 5, 4, 9) + datetime.timedelta(minutes=m)).strftime('%Y-%m-%dT%H:%M:%S.000Z')}, separators=(',', ':'))
        note = json.dumps({'type': 'user', 'message': {'role': 'user', 'content': 'x' * 9000}}); marks = [int(datetime.datetime(2026, m, 1, tzinfo=UTC).timestamp() // 60) for m in range(1, 13)]
        with tempfile.TemporaryDirectory() as d:
            files = {'agent-a.jsonl': [x for m in [*range(0, 90), *range(130, 200)] for x in (said(m), note)], 'agent-b.jsonl': [note] * 50 + [said(3, '<synthetic>')]}; out = {}
            for f, v in files.items():
                with open(os.path.join(d, f), 'w', encoding='utf-8') as h: h.write('\n'.join(v) + '\n')
                for until in (4e9, 0): r = w.scan((0, os.path.join(d, f), True, marks, ((), ()), until, 10 ** 9, 1)); out[f, until] = (r['cut'], w.peak([r['minutes']]) if r['minutes'] else None, w.longest(r['minutes']), len(r['minutes']) and max(b - a for a, b in zip(r['minutes'], r['minutes'][1:])))
        self.assertEqual([out[k][0] for k in out], [False, True, False, True]); self.assertEqual(out['agent-a.jsonl', 0][1:3], out['agent-a.jsonl', 4e9][1:3]); self.assertGreater(out['agent-a.jsonl', 0][3], 39); self.assertIsNone(out['agent-b.jsonl', 0][1]); self.assertIsNone(out['agent-b.jsonl', 4e9][1])
    def test_a_question_and_an_outcry(self):
        yes = {'en': ['WHAT ARE YOU DOING', 'how do i do this', 'whats a comma', 'do you dream', 'did i do it', 'is it done', 'could you look again', 'ok but why', 'hi. are you there', 'cant you see it', 'how long is a novel', 'when is the moon full', 'me lees o solo asientes?'],
               'es': ['qué hago', 'que hora es', 'por que llueve', 'cómo se hace', 'cual es mejor', 'are you there'], 'fr': ['pourquoi il pleut', 'tu peux lire ça'], 'de': ['wie geht das', 'kannst du lesen'], 'pt': ['como faço isso'], 'it': ['come si fa', 'puoi leggere']}
        no = {'en': ['how dare you', 'what a mess', 'how cute', 'do it again', 'is fine', 'could be better', 'when im rich ill buy you a hat', 'have a nice day', 'dont touch it', 'will do', '12 hats. come on robo', 'que bonito'], 'es': ['que bonito', 'cuando puedas', 'como siempre', 'que lo haga otro'], 'fr': ['quand tu veux'], 'de': ['wie schön'], 'pt': ['como sempre'], 'it': ['come on', 'come sempre']}
        for lang, v in yes.items(): self.assertEqual([t for t in v if not w.asks(t, lang)], [])
        for lang, v in no.items(): self.assertEqual([t for t in v if w.asks(t, lang)], [])
    def test_a_story_written_by_hand(self):
        one = lambda k, b, **m: {'k': k, 'a': 'On May 3 you told Claude:', 'b': b, 'q': 1, **m}
        s = {'v': 1, 'mine': 1, 'name': 'Ana', 'year': 2026, 'lang': 'en', 'beats': [{'k': 'open', 'b': 'Ana,', 'c': 'this was your 2026 with Claude.'}, one('hello', 'hi is this thing on'), one('lazy', 'you do it i am a cat'), one('tiny', 'hm', c='Claude answered: “Good hm or bad hm?”'), one('mean', 'you are a toaster'),
            one('flip', 'i give up', a2='Two minutes later you told Claude:', b2='wait i have an idea'), {'k': 'three', 'a': 'You told Claude:', 'q': 1, 'notes': [['On May 3', 'last one'], ['On May 9', 'ok last one'], ['On May 12', 'LAST one']]}, one('praise', 'you were awake when nobody was'), {'k': 'end', 'b': 'Ana,', 'c': 'that was your 2026 with Claude.'}]}
        self.assertEqual(w.by_hand(s), []); more = lambda n: {**s, 'beats': s['beats'][:6] + [{**s['beats'][6], 'notes': [['On May %d' % j, 'note %d of %d' % (j, k)] for j in (1, 2, 3)]} for k in range(n)] + s['beats'][6:]}; self.assertEqual(w.by_hand(more(2)), []); self.assertEqual(w.by_hand(more(3)), ['"three" stands more than 3 times'])
        with_ = lambda j, **m: w.by_hand({**s, 'beats': [{**b, **m} if i == j else b for i, b in enumerate(s['beats'])]}); self.assertEqual(with_(4, c='In the same chat: “sorry”'), []); self.assertIn('no room for "c"', with_(5, c='x')[0]); self.assertIn('at most 45', with_(4, b='you are a toaster with opinions about everything', c='x')[0]); self.assertIn('"only"', with_(4, only='paper')[0])
        two = {**s, 'beats': s['beats'][:-1] + [{**s['beats'][7], 'b': 'good night'}, s['beats'][-1]]}; self.assertIn('"praise" stands more than 1 times', w.by_hand(two)); two['beats'][7:9] = [{**two['beats'][7], 'only': 'blocks'}, {**two['beats'][8], 'only': 'paper'}]; self.assertEqual(w.by_hand(two), [])
        with tempfile.TemporaryDirectory() as d:
            store(os.path.join(d, 's.json'), s); r = run(d, 'UTC', 'link', os.path.join(d, 's.json')); self.assertIn('“you do it i am a cat”', r.stdout); link = r.stdout.strip().split('\n')[-1]; self.assertEqual(w.unpack(link[len('https://example.com/'):]), s)
            s['beats'][3]['b'] = 'twenty and one letters'; s['beats'][2]['b'] = 'thank you 🙏'; s['beats'][4]['b'] = 'my password is hunter2'; s['beats'].insert(5, {'k': 'months', 'a': 'x', 'n': 5, 'c': 'y'}); del s['beats'][1]; store(os.path.join(d, 's.json'), s)
            r = run(d, 'UTC', 'link', os.path.join(d, 's.json'), ok=False); self.assertEqual(r.returncode, 1)
            for x in ('has 22 characters, at most 20', 'has an emoji', 'holds something private', '"months" shows a number', 'Paper has only 5 screens'): self.assertIn(x, r.stdout)
    def test_the_instructions(self):
        """the example and the lines of code for claude.ai, the example of picks.json, the limits in the table, and the characters to replace"""
        t = text(HERE, 'MAKE.md'); block = lambda a: '\n'.join(l[4:] for l in re.search(r'(?m)^    ' + re.escape(a) + r'.*\n(?:    .*\n)*', t)[0].split('\n'))
        story = json.loads(block('{"v": 1')); self.assertEqual(w.by_hand(story), [])
        said = []; exec(block('import base64'), {'story': story, 'print': said.append}); self.assertEqual(w.unpack(said[0][len('https://wrapped.sebxt.com/'):]), story)
        picks = json.loads(block('{"name"')); self.assertFalse({b['k'] for b in picks['beats']} - set(w.KINDS))
        for k, n in w.LIMIT.items(): self.assertRegex(t, r'(?m)^\| %s \|.*\| %d(?: each)? \|' % (k, n))
        self.assertEqual(set(re.findall(r'(?m)^\| (\w+) \|.*\| id \+ \|', t)), w.TWO); self.assertIn('each of the two has at most %d characters' % w.SECOND, t)
        f = os.path.join(HERE, 'page', 'src', 'blocks', 'scenes.ts')
        if os.path.exists(f): self.assertEqual(set(re.findall(r'(?m)^  (\w+): .*c: AFTER', text(f))) | {'tiny'}, w.TWO)
        a, b = re.search(r'(?m)^\| space \|(.*)\|\n.*\n\| %20 \|(.*)\|$', t).groups()
        from urllib.parse import quote
        for x, y in zip(a.split('|'), b.split('|')): self.assertEqual(quote(x.strip(), safe=''), y.strip())
    def test_no_network(self): self.assertFalse(re.search(r'\b(?:urllib|http\.client|socket|requests|ftplib|smtplib)\b', text(TOOL)))


class People(unittest.TestCase):
    """the three invented people, from the record to the address"""

    @classmethod
    def setUpClass(c):
        c.dir = tempfile.mkdtemp()
        for name, (write, zone) in people.PEOPLE.items(): write(os.path.join(c.dir, name)); run(os.path.join(c.dir, name), zone, 'read', '--out', os.path.join(c.dir, name, 'out'))
    @classmethod
    def tearDownClass(c): shutil.rmtree(c.dir)
    def file(self, who, name): return os.path.join(self.dir, who, 'out', name)
    def facts(self, who): return json.loads(text(self.file(who, 'facts.json')))
    def make(self, who, picks, *more, ok=True):
        rows, _ = w.load(os.path.join(self.dir, who, 'out')); find = lambda t: next(r['i'] for r in rows if r['x'] == t)
        for b in picks['beats']:
            if 'say' in b: b['id'] = find(b.pop('say'))
            if 'both' in b: b['ids'] = [find(t) for t in b.pop('both')]
        picks['photos'] = {'without': [1], 'also': [r['i'] for r in rows if len(r['x']) < 60][-20:]}; store(self.file(who, 'picks.json'), picks)
        return run(os.path.join(self.dir, who), people.PEOPLE[who][1], 'make', '--closed', '--out', os.path.join(self.dir, who, 'out'), *more, ok=ok)

    def test_nurse_gets_one_honest_sentence(self):
        self.assertIn('This computer holds 140 messages that you wrote to Claude in 2026.', self.facts('nurse')['thin']); self.assertFalse(os.path.exists(self.file('nurse', 'lines.txt')))
        store(self.file('nurse', 'picks.json'), {'name': 'Tobias', 'beats': []}); self.assertIn('140 messages', run(os.path.join(self.dir, 'nurse'), 'America/Chicago', 'make', '--closed', '--out', os.path.join(self.dir, 'nurse', 'out'), ok=False).stderr)

    def test_novelist(self):
        f = self.facts('novelist'); m = f['moments']; self.assertEqual((f['name'], f['language'], sum(m['months']['m'])), ('Maren', 'en', f['messages'])); self.assertEqual(m['late']['screen'], 'On November 4 you wrote to Claude until 2:57 AM.')
        self.assertLess(int(re.search(r'([\d,]+) words', m['words']['screen'])[1].replace(',', '')), 9000)   # the pasted chapters have 9,600
        r = self.make('novelist', {'name': 'Maren', 'beats': [{'k': 'hello', 'say': 'hello. i write novels. please do not write mine'}, {'k': 'word', 'w': 'please'}, {'k': 'moods', 'both': ['the dog has to die doesnt it', 'i hate you']}]}, ok=False)
        self.assertEqual(r.returncode, 1); self.assertIn('less than ten minutes', r.stdout); self.assertIn('Paper has only 4 screens', r.stdout)
        r = self.make('novelist', {'name': 'Maren', 'beats': [{'k': 'hello', 'say': 'hello. i write novels. please do not write mine'}, {'k': 'months'}, {'k': 'word', 'w': 'please'}, {'k': 'flip', 'both': ['the dog has to die doesnt it', 'i hate you']}, {'k': 'tiny', 'say': 'meow', 'answer': 'Is that you, or the cat?'},
            {'k': 'three', 'both': ['stop saying tapestry', 'you said tapestry again', 'I SAID NO TAPESTRY']}, {'k': 'late'}, {'k': 'night'}, {'k': 'praise', 'say': 'you were the only one awake'}]})
        look = text(self.file('novelist', 'look.txt')); self.assertIn('== Blocks: 8 screens ==', look); self.assertIn('== Paper: 8 screens ==', look); self.assertEqual(look.count('“you were the only one awake”'), 2); self.assertNotIn('awake', r.stdout)   # the person must not read it in the chat
        story = json.loads(text(self.file('novelist', 'story.json'))); self.assertNotIn('tz', story); link = r.stdout.strip().split('\n')[-1]; self.assertTrue(link.startswith('https://example.com/#1'))
        packed = link.split('#1')[1]; self.assertEqual(json.loads(zlib.decompress(base64.urlsafe_b64decode(packed + '=' * (-len(packed) % 4)), -15)), story)
        self.assertEqual([b['k'] for b in story['beats']], 'open hello months word tiny late flip three night praise end'.split()); self.assertEqual(story['beats'][3]['mood'], 'warm')
        self.assertEqual(story['beats'][7]['notes'][2], ['At 3:47 PM', 'I SAID NO TAPESTRY']); self.assertTrue(all(0 <= t < 527040 for t, _ in story['lines']))
    def test_an_export_that_was_unpacked(self):
        home = os.path.join(self.dir, 'novelist'); box = os.path.join(home, 'unpacked'); out = os.path.join(self.dir, 'unpacked'); inside = [f for f in os.listdir(os.path.join(home, 'Downloads')) if f.endswith('.zip')][0]
        with zipfile.ZipFile(os.path.join(home, 'Downloads', inside)) as z: z.extractall(box)
        for way in (box, os.path.join(box, 'conversations.json')):
            run(home, 'America/Chicago', 'read', '--export', way, '--out', out); f = json.loads(text(out, 'facts.json')); self.assertEqual((f['name'], f['messages'], f['moments']['months']), ('Maren', self.facts('novelist')['messages'], self.facts('novelist')['moments']['months']))
            rows, meta = w.load(out); self.assertEqual(w.prove(w.Year(rows, meta['side'], w.Clock('America/Chicago'), 2026), meta, {1, 2, 3}), [])
    def test_another_line_in_each_look(self):
        some = [{'k': 'hello', 'say': 'hello. i write novels. please do not write mine'}, {'k': 'word', 'w': 'please'}, {'k': 'flip', 'both': ['the dog has to die doesnt it', 'i hate you']}, {'k': 'tiny', 'say': 'meow', 'answer': 'Is that you, or the cat?'}, {'k': 'three', 'both': ['stop saying tapestry', 'you said tapestry again', 'I SAID NO TAPESTRY']}, {'k': 'late'}]
        last = lambda *only: [{'k': 'praise', 'say': 'you were the only one awake', **only[0]}, {'k': 'praise', 'say': 'thank you for not writing it for me', **only[1]}]; copy = lambda v: json.loads(json.dumps(v))
        self.make('novelist', {'name': 'Maren', 'beats': copy(some) + last({'only': 'blocks'}, {'only': 'paper'})}); blocks, paper = text(self.file('novelist', 'look.txt')).split('== Paper')
        self.assertEqual([[t in x for t in ('“you were the only one awake”', '“thank you for not writing it for me”')] for x in (blocks, paper)], [[True, False], [False, True]]); self.assertIn('(just after it, #2: “what is a chatbot', blocks)
        self.assertIn('"praise" stands 2 times in one look', self.make('novelist', {'name': 'Maren', 'beats': copy(some) + last({}, {'only': 'paper'})}, ok=False).stdout); self.assertIn('"only" is blocks or paper', self.make('novelist', {'name': 'Maren', 'beats': copy(some[:-1]) + [{'k': 'late', 'only': 'paper'}] + last({'only': 'blocks'}, {'only': 'paper'})}, ok=False).stdout)
    def test_the_friendly_line_is_never_torn(self):
        r = [{'i': i, 't': w.stamp('2026-02-05T%s-05:00' % t), 's': 'z', 'x': x, 'no': '', 'f': 0} for i, t, x in ((1, '10:00:00', 'this is garbage'), (2, '13:00:00', 'ok this is beautiful i love it'), (3, '17:00:00', 'I HATE THIS'))]; y = w.Year(r, {}, w.Clock('America/New_York'), 2026)
        self.assertEqual({(k, *(q[0]['i'] for q in v)) for k, v in w.together(y) if k in ('flip', 'moods')}, {('flip', 1, 2), ('moods', 2, 3)}); hint = lambda *ids: [x for x in w.better(y, [w.beat(y, {'k': 'moods', 'ids': list(ids)}, 'Ana')], [{'k': 'moods', 'ids': list(ids)}]) if 'torn' in x]
        self.assertEqual((len(hint(1, 2)), hint(2, 3)), (1, [])); two = [{'k': 'flip', 'ids': [1, 2]}, {'k': 'flip', 'ids': [2, 3]}]; self.assertIn('Paper: two flip in a row look alike; put another screen between them, a number for example', w.better(y, [w.beat(y, q, 'Ana') for q in two], two)); self.assertEqual(w.beat(y, {'k': 'flip', 'ids': [1, 3]}, 'Ana')['a2'], 'Seven hours later you told Claude:')
    def test_the_calendar_orders_the_quotes(self):
        q = lambda k, *t, **more: ({'k': k, 'q': 1, **more}, {'k': k, **({'id': t[0]} if len(t) == 1 else {'ids': list(t)}), **more}); n = lambda k: ({'k': k, 'n': 9}, {'k': k})
        class Y: row = staticmethod(lambda i: {'t': i})
        def order(*v): v = [({'k': 'open'}, {'k': 'open'}), *v, ({'k': 'end'}, {'k': 'end'})]; at = w.in_order(Y, [b for b, _ in v], [p for _, p in v]); self.assertEqual(sorted(at), list(range(len(v)))); return {look: ' '.join('%s%s' % (v[i][0]['k'], (v[i][1].get('ids') or [v[i][1].get('id', '')])[-1]) for i in at if w.plays(v[i][0], look)) for look in w.LOOKS}
        self.assertEqual(order(q('mean', 40), q('hello', 5), n('months'), q('lazy', 30), q('three', 1, 2, 90), n('night'), q('flip', 60, 61), q('praise', 70)), {'Blocks': 'open hello5 lazy30 months mean40 praise70 end', 'Paper': 'open hello5 flip61 night three90 praise70 end'})
        self.assertEqual(order(q('hello', 5), q('lazy', 80), q('praise', 50, only='blocks'), q('three', 10, 20, 30), q('praise', 25, only='paper'), q('undo', 28)), {'Blocks': 'open hello5 lazy80 praise50 end', 'Paper': 'open hello5 praise25 undo28 three30 end'})
        self.assertEqual(order(q('hello', 5), q('praise', 50), n('word'), q('late', 20), q('three', 60, 61, 62)), {'Blocks': 'open hello5 late20 word praise50 end', 'Paper': 'open hello5 word praise50 three62 end'})   # word and praise play in both, so they cannot change places in one of them only
    def test_student_on_a_strange_clock(self):
        home = os.path.join(self.dir, 'student'); out = os.path.join(self.dir, 'abroad'); clock = lambda: json.loads(text(out, 'facts.json'))['clock']
        run(home, 'America/Los_Angeles', 'read', '--out', out); self.assertIn('do not lie in the night', clock()['wrong']); run(home, 'America/Los_Angeles', 'read', '--tz', 'Europe/Madrid', '--out', out); self.assertNotIn('wrong', clock()); self.assertNotIn('wrong', self.facts('student')['clock'])
        rows, _ = w.load(out); i = lambda t: next(r['i'] for r in rows if r['x'] == t); say = json.loads(json.dumps({**w.SAY, **SPANISH})); store(os.path.join(out, 'say.json'), say)
        store(os.path.join(out, 'picks.json'), {'name': 'Lucía', 'lang': 'es', 'beats': [{'k': 'hello', 'id': 1}, {'k': 'basic', 'id': i('que es la terminal')}, {'k': 'months'}, {'k': 'moods', 'ids': [i('eres un genio'), i('eres un inutil')]}, {'k': 'word', 'w': 'por favor'}, {'k': 'spell', 'w': 'definitivamente'}, {'k': 'night'}, {'k': 'long'}], 'photos': {}})
        run(home, 'America/Los_Angeles', 'make', '--closed', '--out', out); s = json.loads(text(out, 'story.json')); self.assertEqual(s['tz'], 'Europe/Madrid'); self.assertGreater(len(s['lines']), 60)
        self.assertRegex(next(b['a'] for b in s['beats'] if b['k'] == 'long'), r'^Del \d+ al \d+ de diciembre Claude')

    def test_student_in_spanish(self):
        f = self.facts('student'); m = f['moments']; self.assertEqual((f['language'], f['left out']['sent by a script']), ('es', 40)); self.assertEqual(f['messages'], f['sources']['history.jsonl'])
        self.assertIn('7 Claudes', m['many']['screen']); self.assertIn('5 hours', m['long']['screen']); self.assertTrue(m['commands']['screen'].startswith('Since November 20,')); self.assertEqual(m['spell'][0]['w'], 'definitivamente')
        picks = lambda: {'name': 'Lucía', 'lang': 'es', 'beats': [{'k': 'hello', 'say': 'hola, eres real o eres un compañero de clase'}, {'k': 'basic', 'say': 'que es la terminal'}, {'k': 'months'}, {'k': 'moods', 'both': ['eres un genio', 'eres un inutil']}, {'k': 'word', 'w': 'por favor'}, {'k': 'long'}, {'k': 'spell', 'w': 'definitivamente'}, {'k': 'night'}, {'k': 'lazy', 'say': 'hazlo tu, yo hago la cena'}]}
        self.assertIn('sentences are English', self.make('student', picks(), ok=False).stdout)
        say = json.loads(json.dumps({**w.SAY, **SPANISH})); store(self.file('student', 'say.json'), say)
        self.make('student', picks()); b = {b['k']: b for b in json.loads(text(self.file('student', 'story.json')))['beats']}
        self.assertEqual(b['moods']['a'], 'El 22 de abril le dijiste a Claude:'); self.assertEqual(b['moods']['a2'], 'Cuatro horas después le dijiste a Claude:'); self.assertEqual(b['lazy']['a'], 'El 25 de septiembre le dijiste a Claude:'); self.assertEqual(b['word']['w'], 'por favor')
        p, same = picks(), 'Tienes razón, el índice empezaba en uno.'; p['beats'][-1:] = [{'k': 'flip', 'say': 'te quiero mas que a mi portátil', 'answer': same}, {'k': 'praise', 'say': 'matrícula de honor. MATRÍCULA. DE. HONOR.', 'answer': same}]; self.assertIn('stands under 2 messages', self.make('student', p, ok=False).stdout)
        say['quote']['told_at'] = 'El {date} le dijiste a Claude:'; store(self.file('student', 'say.json'), say); self.assertIn('say.quote.told_at', self.make('student', picks(), ok=False).stdout)


SPANISH = {
    'since': {'month': '{month}', 'day': 'el {date}'}, 'thousands': '.', 'date': '{day} de {month}', 'time': '{H}:{mm}', 'month_names': 'enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre'.split(), 'numbers': 'Dos Tres Cuatro Cinco Seis Siete Ocho Nueve Diez Once Doce'.split(),
    'gap': {'seconds': '{n} segundos después', 'minute': 'Un minuto después', 'minutes': '{n} minutos después', 'hour': 'Una hora después', 'hours': '{n} horas después', 'day': 'Al día siguiente', 'days': '{n} días después'}, 'open': {'b': '{name},', 'c': 'este fue tu {year} con Claude.'}, 'end': {'b': '{name},', 'c': 'ese fue tu {year} con Claude.'},
    'quote': {'told': 'El {date} le dijiste a Claude:', 'asked': 'El {date} le preguntaste a Claude:', 'told_at': 'El {date} a las {time} le dijiste a Claude:', 'asked_at': 'El {date} a las {time} le preguntaste a Claude:', 'wrote': 'El {date} le escribiste a Claude:'},
    'basic': {'same': 'El mismo día le preguntaste a Claude:', 'next': 'Al día siguiente le preguntaste a Claude:'}, 'months': {'a': 'Le enviaste a Claude', 'c': 'mensajes.'},
    'word': {'said': 'Le dijiste {l}{word}{r} a Claude', 'asked': 'Le preguntaste a Claude {l}{word}{r}', 'called': 'Llamaste a Claude {l}{word}{r}', 'c': 'veces.'}, 'flip': {'told': '{gap} le dijiste a Claude:', 'asked': '{gap} le preguntaste a Claude:', 'answer': 'Claude respondió:'},
    'moods': {'a': 'El {date} le dijiste a Claude:', 'a2': '{gap} le dijiste a Claude:'}, 'night': {'a': 'Le escribiste a Claude', 'c': 'veces después de medianoche.'}, 'spell': {'a': 'Escribiste {l}{word}{r} de', 'c': 'maneras distintas.'},
    'long': {'a': 'El {date} Claude trabajó para ti', 'u': 'horas', 'c': 'sin una pausa de 10 minutos.', 'days': 'Del {date} al {date2} Claude trabajó para ti'}, 'fix': [['a las 1:', 'a la 1:']],
}

if __name__ == '__main__': unittest.main(verbosity=1)
