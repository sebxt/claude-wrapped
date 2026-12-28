#!/usr/bin/env python3
"""Three invented people and their records of 2026, in the true file formats. None of them exists; every sentence is made up.

    python3 tests/people.py FOLDER

FOLDER/novelist   Maren, writes a novel, has only the export of claude.ai (a zip), lives in Chicago
FOLDER/student    Lucía, studies computer science in Madrid, writes Spanish in Claude Code: history.jsonl of the year, chat files of the last 30 days
FOLDER/nurse      Tobias, asked Claude Code 140 things: too little for a story"""
import datetime, io, json, os, random, sys, uuid, zipfile

UTC = datetime.timezone.utc


def offset(zone, d):
    """hours from UTC, with summer time; written out so that the test does not lean on the time zones it tests"""
    last = lambda m: max(datetime.date(2026, m, k) for k in range(25, 32) if datetime.date(2026, m, k).weekday() == 6)
    if zone == 'Madrid': return 2 if datetime.datetime(2026, 3, last(3).day, 2) <= d < datetime.datetime(2026, 10, last(10).day, 3) else 1
    return -5 if datetime.datetime(2026, 3, 8, 2) <= d < datetime.datetime(2026, 11, 1, 2) else -6


def utc(zone, d): return (d - datetime.timedelta(hours=offset(zone, d))).replace(tzinfo=UTC)
def iso(t): return t.strftime('%Y-%m-%dT%H:%M:%S.') + '%03dZ' % (t.microsecond // 1000)


def day(rnd, a, b, hours):
    """a moment of the person's day between two dates"""
    d = datetime.date.fromordinal(rnd.randint(a.toordinal(), b.toordinal())); h = rnd.choice(hours)
    return datetime.datetime(d.year, d.month, d.day, h, rnd.randint(0, 59), rnd.randint(0, 59), rnd.randint(0, 999) * 1000)


# ---------------------------------------------------------------- Maren

MAREN = [  # (when, words, what Claude answered)
    ('01-06 21:14', 'hello. i write novels. please do not write mine', 'Understood. Your novel stays yours. What would you like to talk through?'),
    ('01-06 21:20', 'what is a chatbot allowed to have an opinion about', None),
    ('01-07 09:02', 'is it cheating if you only tell me what is boring', None),
    ('01-19 23:48', 'be honest is chapter one boring', None), ('01-19 23:51', 'ok ouch', 'I can be gentler. Do you want me to be?'), ('01-19 23:52', 'no. again, but meaner', None),
    ('02-02 22:10', 'i have used the word "luminous" eleven times. take away my license', None), ('02-11 16:30', 'the dog cannot die. i will not discuss it', None),
    ('02-14 20:05', 'the dog has to die doesnt it', None), ('02-14 20:09', 'i hate you', 'That sounds like a hard night with chapter nine. We can leave the dog alive today.'),
    ('03-03 01:37', 'why is my villain more likeable than my husband', None), ('03-08 03:20', 'it is three in the morning and i have finally killed the lighthouse keeper', None),
    ('03-21 11:11', 'give me a word for the smell of rain that is not petrichor. everyone is sick of petrichor', None), ('04-02 15:44', 'stop saying tapestry', None),
    ('04-02 15:46', 'you said tapestry again', None), ('04-02 15:47', 'I SAID NO TAPESTRY', None), ('04-18 10:02', 'my cat walked across chapter twelve and improved it', None),
    ('04-29 19:30', 'if you were a character i would cut you', None), ('05-05 08:15', 'good morning, my little ghost', 'Good morning. Which chapter are we haunting today?'),
    ('05-05 14:40', 'you are a thesaurus with a god complex', None), ('05-17 22:58', 'wait. actually no. put the storm back, the whole book needs the storm', None),
    ('06-01 12:00', 'comma or no comma. choose. my marriage depends on it', None), ('06-14 23:15', 'i read it out loud to the goldfish and he left', None),
    ('06-30 17:20', 'do you ever get tired of my sentences', None), ('07-09 02:44', 'nobody warns you that the middle of a novel is a swamp', None),
    ('07-22 20:20', 'i am never writing again', None), ('07-22 20:26', 'ok new idea what if the sister did it', None), ('08-03 10:10', 'meow', 'Is that you, or the cat?'),
    ('08-15 21:33', 'delete the last forty pages. no dont. no do', None), ('08-28 16:16', 'tell me it is good and then tell me the truth', None),
    ('09-09 09:09', 'the semicolon is a comma that went to college', None), ('09-20 23:59', 'thank you for not writing it for me', None), ('10-04 13:13', 'what would you do if you had hands', None),
    ('10-17 22:22', 'oh. oh that is the ending', None), ('10-31 00:31', 'i just cried over a man i invented', None), ('11-08 18:18', 'four hundred pages and it comes down to one adverb', None),
    ('11-19 07:45', 'she said yes!!! the agent said YES!!!', None), ('11-19 07:47', 'read it back to me. slowly. i want to hear it from someone else', None), ('12-05 21:00', 'so what do we do now', 'Whatever you like. You finished a book.'),
    ('12-06 10:30', 'the dog lives by the way', None), ('12-14 22:05', 'you were the only one awake', None),
]
MAREN_DAILY = ['chapter {n}, second paragraph. does the {thing} come too early', 'is "{word}" too much here', 'another word for {word} please', 'would a lighthouse keeper in 1911 know what a {thing} is',
               'please read this and tell me only where you got bored', 'shorter please', 'too pretty. again', 'does {who} sound like a real person in this scene', 'please check the {thing} in chapter {n}, i think it changes color',
               'how long does it take to row {n} miles in bad weather', 'what do you call the part of a boat where you put the {thing}', 'please list every time {who} looks out of a window', 'i moved the {thing} to chapter {n}. does anything break',
               'no, {who} would never say that', 'please be strict with chapter {n}', 'i think {who} knows about the {thing}. should the reader know too', 'what was the weather like in maine in march 1911', 'please find every "suddenly"',
               'that is better than mine and i am annoyed', 'keep the {thing}, lose the {word}', 'is the first line still the first line', 'what is wrong with page {n}', 'it reads like a manual for a {thing}', 'yes. that one', 'no', 'please no adverbs']
MAREN_FILL = dict(thing=['lantern', 'teapot', 'letter', 'rowboat', 'ladder', 'telescope', 'violin', 'red coat', 'gravestone', 'biscuit tin', 'whale bone', 'fog horn'], word=['luminous', 'gleaming', 'sorrow', 'quietly', 'murmured', 'ancient', 'salt', 'yearning', 'crimson'],
                  who=['the widow', 'the keeper', 'the sister', 'the priest', 'the boy', 'the inspector'])


def novelist(folder):
    rnd = random.Random(1911); said = [(datetime.datetime.strptime('2026-' + w, '%Y-%m-%d %H:%M'), t, a) for w, t, a in MAREN]
    for _ in range(860):
        t = rnd.choice(MAREN_DAILY).format(n=rnd.randint(2, 31), **{k: rnd.choice(v) for k, v in MAREN_FILL.items()})
        said.append((day(rnd, datetime.date(2026, 1, 8), datetime.date(2026, 12, 20), [8, 9, 10, 11, 14, 15, 16, 20, 21, 21, 22, 22, 23, 23, 0]), t, None))
    # the last night before the deadline
    said += [(datetime.datetime(2026, 11, 3, 21, 0) + datetime.timedelta(minutes=17 * k), t, None) for k, t in enumerate(['deadline tomorrow. do not be nice', 'read chapter 30', 'read chapter 31', 'the {0} is back'.format('teapot'), 'why did i put a teapot in a storm', 'ok', 'coffee',
             'read it again', 'again', 'who wrote this', 'i did', 'it is fine', 'it is not fine', 'chapter 31 again', 'last page', 'is it dark outside or is that me', 'no more teapots', 'one more read', 'ok the end is good', 'the end is good right', 'i am sending it', 'sent it. god help us all'])]
    said.sort(key=lambda r: r[0]); chats, chat, last = [], None, None
    for d, t, a in said:
        if last is None or (d - last).total_seconds() > 5400: chat = dict(uuid=str(uuid.UUID(int=rnd.getrandbits(128))), name='The lighthouse', summary='', account={'uuid': 'a'}, chat_messages=[]); chats.append(chat)
        last = d; at = utc('Chicago', d)
        for sender, text, when in (('human', t, at), ('assistant', a or rnd.choice(['Here is what I notice.', 'You’re right. I would cut the first sentence.', 'It works, but the second image is stronger than the first.', 'You’re absolutely right, she would never say that.', 'I got bored in the third paragraph.']), at + datetime.timedelta(seconds=9))):
            z = when.strftime('%Y-%m-%dT%H:%M:%S.%f') + 'Z'
            chat['chat_messages'].append(dict(uuid=str(uuid.UUID(int=rnd.getrandbits(128))), text=text, content=[dict(start_timestamp=z, stop_timestamp=z, type='text', text=text, citations=[])], sender=sender, created_at=z, updated_at=z, attachments=[], files=[]))
    # a chapter she pasted: it stands in the message itself, and nothing marks it
    c = chats[40]['chat_messages'][0]; c['text'] += '\n\n' + 'The fog came up the stairs before the keeper did. ' * 400; c['content'][0]['text'] = c['text']
    chats[41]['chat_messages'][0]['attachments'] = [dict(file_name='chapter9.txt', file_size=30000, file_type='txt', extracted_content='The dog waited. ' * 2000)]
    for c in chats: c['created_at'] = c['chat_messages'][0]['created_at']; c['updated_at'] = c['chat_messages'][-1]['created_at']
    os.makedirs(os.path.join(folder, 'Downloads'), exist_ok=True)
    with zipfile.ZipFile(os.path.join(folder, 'Downloads', 'data-2026-12-21-09-00-00-batch-0000.zip'), 'w', zipfile.ZIP_DEFLATED) as z:
        z.writestr('conversations.json', json.dumps(chats[::-1], ensure_ascii=False)); z.writestr('users.json', json.dumps([dict(uuid='a', full_name='Maren Holloway', email_address='maren@example.com')])); z.writestr('projects.json', '[]')


# ---------------------------------------------------------------- Lucía

LUCIA = [
    ('01-12 17:03', 'hola, eres real o eres un compañero de clase'), ('01-12 17:06', 'que es un puntero y por que me odia'), ('01-13 18:20', 'que es la terminal'),
    ('02-04 23:58', 'la entrega es en dos minutos'), ('02-05 00:01', 'da igual ya'), ('02-05 00:03', 'ESPERA HAN AMPLIADO EL PLAZO'), ('02-20 02:15', 'por que compila si esta mal'),
    ('03-01 16:40', 'explicamelo como si fuera mi abuela'), ('03-01 16:44', 'mi abuela lo ha entendido y yo no'), ('03-15 01:12', 'jajaja el bug era yo'), ('03-29 03:10', 'me han robado una hora de sueño y no fuiste tu'),
    ('04-10 19:19', 'me rindo'), ('04-10 19:24', 'espera ya funciona'), ('04-22 12:30', 'eres un genio'), ('04-22 16:45', 'eres un inutil'), ('05-06 23:20', 'borra todo y finge que no ha pasado nada'),
    ('05-19 04:02', 'he soñado con un punto y coma'), ('05-19 04:05', 'era enorme'), ('06-02 10:00', 'hoy es el examen, dime algo bonito'), ('06-02 14:30', 'NO ENTRO NADA DE LO QUE ESTUDIAMOS'),
    ('06-18 13:00', 'he aprobado!!!!! hemos aprobado!!!!!'), ('07-30 22:10', 'estoy en la playa y pienso en la recursividad, ayuda'), ('09-11 09:30', 'he vuelto. me echabas de menos?'),
    ('09-25 20:20', 'hazlo tu, yo hago la cena'), ('10-08 21:15', 'no toques nada'), ('10-08 21:16', 'que has tocado'), ('10-08 21:18', 'VUELVE A TOCARLO'), ('10-20 18:18', 'miau'),
    ('10-25 02:30', 'son las dos y media otra vez, literalmente'), ('11-05 17:17', 'en realidad no, déjalo como estaba, el error era más bonito'), ('11-14 22:40', 'si apruebas esta asignatura por mi te invito a croquetas'),
    ('12-01 19:05', 'me lees o solo asientes?'), ('12-03 03:41', 'solo una linea mas y me duermo'), ('12-09 18:00', 'te quiero mas que a mi portátil'), ('12-12 23:30', 'mi madre pregunta si comes'), ('12-18 13:20', 'matrícula de honor. MATRÍCULA. DE. HONOR.'),
]
LUCIA_DAILY = ['por favor arregla el bucle de la práctica {n}', 'por que me da error en la linea {n}', 'no funciona', 'sigue', 'vale', 'explica la función {f} otra vez', 'por favor hazlo mas corto', 'definitivamente el fallo esta en {f}', 'ejecuta las pruebas otra vez',
               'gracias', 'no entiendo el ejercicio {n}', 'por favor comenta el código en español', 'eso no es lo que pide el enunciado', 'que hace {f}', 'ahora con listas enlazadas', 'compila pero no imprime nada', 'gracias, ahora la práctica {n}', 'otra vez el mismo error',
               'completamente mal', 'pon nombres de variables normales', 'ordena los apuntes del tema {n}', 'dime solo la respuesta', 'no me des la respuesta', 'por favor', 'vale gracias', 'porfa mira la memoria', 'cuanto falta', 'es para mañana', 'es para hoy', 'jajaja vale']
WRONG = ['definitivamnte', 'definitvamente', 'definitibamente', 'deifnitivamente']


def lines(path, rows):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8', newline='\n') as f:
        for r in rows: f.write(json.dumps(r, ensure_ascii=False, separators=(',', ':')) + '\n')


class Chat:
    """one chat file of Claude Code"""

    def __init__(self, rnd, project, door='cli', helper=None):
        self.id, self.rnd, self.project, self.door, self.helper, self.rows, self.last = str(uuid.UUID(int=rnd.getrandbits(128))), rnd, project, door, helper, [], None

    def add(self, t, kind, **more):
        u = str(uuid.UUID(int=self.rnd.getrandbits(128)))
        self.rows.append(dict(parentUuid=self.last, isSidechain=bool(self.helper), **more, type=kind, uuid=u, timestamp=iso(t), userType='external', entrypoint=self.door, cwd=self.project, sessionId=self.id, version='2.1.300', gitBranch='main')); self.last = u; return u

    def user(self, t, text, **more): return self.add(t, 'user', message=dict(role='user', content=text), **{'promptSource': 'typed', **more})
    def claude(self, t, *content): return self.add(t, 'assistant', message=dict(model='claude-opus-5-6', id='msg_%024x' % self.rnd.getrandbits(96), type='message', role='assistant', content=list(content), stop_reason=None, usage=dict(input_tokens=3, output_tokens=9)))
    def text(self, t, words): return self.claude(t, dict(type='text', text=words))
    def shell(self, t, command, out='ok'):
        i = 'toolu_%024x' % self.rnd.getrandbits(96); self.claude(t, dict(type='tool_use', id=i, name='Bash', input=dict(command=command)))
        self.add(t + datetime.timedelta(seconds=2), 'user', message=dict(role='user', content=[dict(tool_use_id=i, type='tool_result', content=out, is_error=False)]), toolUseResult=dict(stdout=out, stderr=''))
    def queued(self, t, text): return self.add(t, 'attachment', attachment=dict(type='queued_command', prompt=text, commandMode='prompt', origin=dict(kind='human'), source_uuid=str(uuid.UUID(int=self.rnd.getrandbits(128)))))
    def save(self, home): lines(os.path.join(home, '.claude', 'projects', self.project.replace('/', '-'), self.id + '.jsonl') if not self.helper else os.path.join(home, '.claude', 'projects', self.project.replace('/', '-'), self.helper, 'subagents', 'agent-%s.jsonl' % self.id[:12]), self.rows)


def student(folder):
    rnd = random.Random(42); project = '/home/lucia/practicas'; said = [(datetime.datetime.strptime('2026-' + w, '%Y-%m-%d %H:%M').replace(second=rnd.randint(0, 59)), t) for w, t in LUCIA]
    for _ in range(1240):
        t = rnd.choice(LUCIA_DAILY).format(n=rnd.randint(1, 9), f=rnd.choice(['fibonacci', 'ordenar', 'insertar', 'malloc', 'main']))
        if 'definitivamente' in t and rnd.random() < .45: t = t.replace('definitivamente', rnd.choice(WRONG))
        a, b = rnd.choice([((1, 14), (2, 28)), ((3, 1), (4, 30)), ((5, 1), (6, 17)), ((9, 12), (10, 31)), ((11, 1), (12, 19)), ((11, 20), (12, 19))])
        said.append((day(rnd, datetime.date(2026, *a), datetime.date(2026, *b), [12, 16, 17, 18, 18, 19, 19, 20, 21, 22, 23, 23, 0, 1]), t))
    said += [(datetime.datetime(2026, 12, 2, 22, 30) + datetime.timedelta(minutes=23 * k), t) for k, t in enumerate(['sigue', 'no funciona', 'otra vez', 'por favor', 'cafe', 'sigue', 'por que', 'ahora si', 'ahora no', 'sigue', 'casi', 'POR FAVOR', 'sigue'])]
    said.sort(); recent = datetime.datetime(2026, 11, 20); told, chat, last = [], None, None; chats = []; session = ''
    for d, t in said:
        at = utc('Madrid', d); new = last is None or (d - last).total_seconds() > 7200 or d >= recent and chat is None; last = d
        if new:
            session = str(uuid.UUID(int=rnd.getrandbits(128)))
            if d >= recent: chat = Chat(rnd, project); session = chat.id; chats.append(chat)
        paste = {}
        shown = t
        if rnd.random() < .03: shown = t + ' [Pasted text #1 +38 lines]'; paste = {'1': dict(id=1, type='text', content='int main() { return 0; }\n' * 38)}
        told.append(dict(display=shown, pastedContents=paste, timestamp=int(at.timestamp() * 1000), project=project, sessionId=session))
        if d < recent: continue
        chat.user(at + datetime.timedelta(milliseconds=40), t + ('\n' + paste['1']['content'] if paste else '')); s = datetime.timedelta(seconds=1)
        for k in range(rnd.randint(1, 5)): chat.shell(at + s * (6 + 9 * k), rnd.choice(['gcc -Wall practica.c -o practica', './practica', 'make test', 'cat practica.c']))
        chat.text(at + s * 60, 'Tienes razón, el índice empezaba en uno.' if rnd.random() < .2 else 'Miau. ¿Seguimos con la práctica?' if t == 'miau' else 'Hecho. Las pruebas pasan.')
    # six helpers on one evening, and a long night of work without a break
    big = chats[-3]; t0 = utc('Madrid', datetime.datetime(2026, 12, 16, 22, 5))
    for k in range(6):
        h = Chat(rnd, project, helper=big.id); h.user(t0 + datetime.timedelta(seconds=k), 'Revisa el ejercicio %d y devuelve los fallos.' % k, promptSource=None)
        for m in range(0, 25 + 5 * k, 4): h.shell(t0 + datetime.timedelta(minutes=m, seconds=5 + k), 'make test')
        h.text(t0 + datetime.timedelta(minutes=26 + 5 * k), 'Sin fallos.'); h.save(folder)
    for m in range(0, 5 * 60 + 20, 6): big.shell(t0 + datetime.timedelta(minutes=m), 'make bench')
    # what programs wrote into the same files
    c = chats[-1]; t1 = utc('Madrid', datetime.datetime(2026, 12, 18, 18, 0))
    c.user(t1, '<system-reminder>\nRemember the rules of the project.\n</system-reminder>', isMeta=True, promptSource='system'); c.user(t1, '<command-name>/clear</command-name>\n<command-message>clear</command-message>\n<command-args></command-args>')
    c.user(t1, 'This session is being continued from a previous conversation that ran out of context.', isCompactSummary=True, isVisibleInTranscriptOnly=True); c.user(t1, 'Stop hook feedback: run the tests', isMeta=True)
    for x in chats: x.save(folder)
    # a script that asked Claude forty times the same thing
    for k in range(40): x = Chat(rnd, '/home/lucia/bot'); x.user(utc('Madrid', datetime.datetime(2026, 12, 10, 12, 0)) + datetime.timedelta(minutes=k), 'Resume este correo en una frase.', promptSource=None); x.save(folder)
    told += [dict(display=c, pastedContents={}, timestamp=int(utc('Madrid', datetime.datetime(2026, 5, k + 1, 18)).timestamp() * 1000), project=project, sessionId='c%d' % k) for k, c in enumerate(['/clear', '/model opus', '/exit', '! ls'])]
    lines(os.path.join(folder, '.claude', 'history.jsonl'), sorted(told, key=lambda r: r['timestamp']))
    with open(os.path.join(folder, '.claude.json'), 'w', encoding='utf-8') as f: json.dump(dict(oauthAccount=dict(displayName='Lucía', emailAddress='lucia@example.com')), f)


# ---------------------------------------------------------------- Tobias

def nurse(folder):
    rnd = random.Random(7); asks = ['make a table for the shifts of week {n}', 'swap thursday and friday', 'add a column for breaks', 'print it on one page', 'thanks', 'make the letters bigger', 'how do i open a csv', 'the total for week {n} is wrong', 'same for next month', 'put night shifts in blue']
    told = [dict(display=rnd.choice(asks).format(n=rnd.randint(1, 52)), pastedContents={}, timestamp=int(utc('Chicago', day(rnd, datetime.date(2026, 2, 1), datetime.date(2026, 12, 15), [6, 7, 14, 15, 22])).timestamp() * 1000), project='/Users/tobias/shifts', sessionId='s%d' % (k // 6)) for k in range(140)]
    lines(os.path.join(folder, '.claude', 'history.jsonl'), sorted(told, key=lambda r: r['timestamp']))


PEOPLE = {'novelist': (novelist, 'America/Chicago'), 'student': (student, 'Europe/Madrid'), 'nurse': (nurse, 'America/Chicago')}

if __name__ == '__main__':
    for name, (write, _) in PEOPLE.items(): write(os.path.join(sys.argv[1], name))
    print('Written to', os.path.abspath(sys.argv[1]))
