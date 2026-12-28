#!/usr/bin/env python3
"""Makes words.txt and books.json from books of Project Gutenberg that are in the public domain in the United States.
Not needed to make a Wrapped: both files are in the repository. This one needs the network.

    python3 tests/words.py FOLDER_FOR_THE_TEXTS

words.txt: for each language the words of these books, most frequent first, then words of today that old books do not have. English also gets the words of
ENABLE (a word list in the public domain) that look like a wrong spelling of a frequent word but are none: wording is not a wrong working.
books.json: for each language the books that the scene "words" may name, most widely known first, with their number of words.
A word is what stands between two spaces and has a letter or a digit in it. The text between Gutenberg's START and END lines counts."""
import collections, json, os, re, subprocess, sys, time, unicodedata

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# language: how many words to keep, then (number at gutenberg.org, title on the screen or None when the book is only read for its words)
BOOKS = {
    'en': (24000, [(64317, 'The Great Gatsby'), (1342, 'Pride and Prejudice'), (84, 'Frankenstein'), (11, 'Alice’s Adventures in Wonderland'), (345, 'Dracula'),
                   (2701, 'Moby-Dick'), (46, 'A Christmas Carol'), (1513, 'Romeo and Juliet'), (2600, 'War and Peace'), (5200, 'Metamorphosis'), (14838, 'The Tale of Peter Rabbit'),
                   (1952, 'The Yellow Wallpaper'), (55, None), (16, None), (1661, None), (98, None), (174, None), (1400, None), (76, None), (74, None), (1260, None), (768, None),
                   (35, None), (36, None), (120, None), (1727, None), (514, None), (113, None), (236, None)]),
    'es': (22000, [(2000, 'Don Quijote de la Mancha'), (17340, 'Marianela'), (49836, 'Niebla'), (39209, 'Platero y yo'), (29506, 'El sombrero de tres picos'), (14765, None),
                   (13507, None), (16413, None), (16961, None), (17013, None), (17073, None), (17223, None), (18005, None), (52262, None)]),
    'fr': (22000, [(800, 'Le Tour du monde en quatre-vingts jours'), (4650, 'Candide'), (14155, 'Madame Bovary'), (13951, 'Les Trois Mousquetaires'), (1256, None), (5711, None),
                   (798, None), (2650, None), (17489, None), (17493, None), (18244, None), (19657, None), (32854, None), (5097, None)]),
    'de': (22000, [(22367, 'Die Verwandlung'), (2229, 'Faust'), (69327, 'Der Prozess'), (34811, 'Buddenbrooks'), (12108, 'Der Tod in Venedig'), (2407, None), (2408, None),
                   (2499, None), (5323, None), (7205, None), (7500, None), (35312, None), (6651, None)]),
    'pt': (18000, [(55752, 'Dom Casmurro'), (54829, 'Memórias Póstumas de Brás Cubas'), (3333, 'Os Lusíadas'), (40409, 'Os Maias'), (16425, None), (18220, None), (42942, None), (24401, None)]),
    'it': (16000, [(52484, 'Le avventure di Pinocchio'), (1009, 'Inferno'), (45334, None), (1012, None)]),
}
TODAY = {
    'en': """okay app apps website websites email emails laptop screenshot screenshots internet online offline download downloads upload password login button buttons click
        phone iphone android google youtube video videos photo photos computer software hardware wifi server servers database code coding bug bugs debug deploy script scripts
        spreadsheet template feature features update updates install folder folders file files browser tab tabs chat chatbot robot robots gonna wanna gotta kinda sorta dunno lol lmao
        omg wtf idk tbh btw thx pls plz nope yep yeah yup hey hi bro dude guys awesome cool amazing super weird crazy basically literally definitely actually probably
        unacceptable unbelievable ridiculous embarrassing frustrating frustrated annoying incredible hilarious accidentally automatically simplify simpler
        professional presentation presentations conversation conversations recommendation recommendations optimize minimalist aesthetic vibe vibes emoji selfie podcast playlist
        tv movie movies pizza taco tacos burger smartphone tablet keyboard mouse pixel pixels background backgrounds font fonts logo logos layout design designs designer
        minecraft fortnite roblox pokemon nintendo playstation netflix spotify instagram tiktok facebook twitter snapchat whatsapp reddit uber amazon disney barbie batman spiderman
        homepage dashboard notification notifications calendar schedule meeting meetings analytics marketing startup entrepreneur restaurant restaurants recipe
        plagiarism bibliography psychology economics semester homework professor assignment assignments thesis""",
    'es': """vale ok app web internet correo ordenador computadora móvil celular archivo archivos carpeta código programa contraseña pantalla botón descargar subir instalar error errores
        jaja jajaja tío tía guay genial porfa porfi entrega entregar práctica prácticas examen exámenes asignatura asignaturas apuntes universidad bucle función funciones variable variables
        definitivamente automáticamente completamente básicamente literalmente increíble imposible desastre televisión película películas foto fotos vídeo videos""",
    'fr': """ok appli internet ordinateur portable fichier fichiers dossier code programme écran bouton télécharger installer erreur erreurs mdr ptdr lol salut coucou génial cool
        super définitivement automatiquement complètement littéralement incroyable cauchemar vidéo vidéos photo photos film films télé""",
    'de': """okay app internet computer handy laptop datei dateien ordner code programm passwort bildschirm knopf herunterladen installieren fehler lol haha hallo tschüss krass geil
        super definitiv automatisch wortwörtlich unglaublich katastrophe fernseher film filme foto fotos video videos""",
    'pt': """ok app internet computador celular telemóvel arquivo arquivos ficheiro ficheiros pasta código programa senha tela ecrã botão baixar instalar erro erros kkk kkkk rsrs oi olá legal
        cara definitivamente automaticamente completamente literalmente incrível desastre televisão filme filmes foto fotos vídeo vídeos você vocês""",
    'it': """ok app internet computer cellulare telefono cartella codice programma password schermo pulsante scaricare installare errore errori ciao haha boh figo bello
        definitivamente automaticamente completamente letteralmente incredibile disastro televisione film foto video""",
}


ENABLE = 'https://raw.githubusercontent.com/dolph/dictionary/master/enable1.txt'


def fetch(path, url):
    if os.path.exists(path): return
    subprocess.run(['curl', '-sSf', '-m', '60', '-A', 'Mozilla/5.0', '-o', path, url], check=True); time.sleep(1.5)


def cuts(w):
    a = {w[:i] + w[i + 1:] for i in range(len(w))}
    return a | {b[:i] + b[i + 1:] for b in a for i in range(len(b))} | {w}


def lookalikes(folder, words):
    """the words of ENABLE that are at most two letters away from a frequent long word"""
    path = os.path.join(folder, 'enable1.txt'); fetch(path, ENABLE)
    near = {k for w in words[:9000] if len(w) > 6 for k in cuts(w)}; have = set(words)
    with open(path) as f: return [w for w in f.read().split() if 5 <= len(w) < 20 and w not in have and not cuts(w).isdisjoint(near)]


def text(folder, n):
    path = os.path.join(folder, '%d.txt' % n)
    fetch(path, 'https://www.gutenberg.org/cache/epub/%d/pg%d.txt' % (n, n))
    t = open(path, encoding='utf-8-sig').read()
    a = re.search(r'\*\*\* ?START OF.*?\*\*\*', t, re.S); b = re.search(r'\*\*\* ?END OF', t)
    return t[a.end() if a else 0:b.start() if b else len(t)]


def main(folder):
    os.makedirs(folder, exist_ok=True)
    books, out = {}, []
    for lang, (keep, titles) in BOOKS.items():
        seen, low, books[lang] = collections.Counter(), collections.Counter(), []
        for n, title in titles:
            t = unicodedata.normalize('NFC', text(folder, n)).replace('_', '')
            words = [w for w in t.split() if re.search(r'\w', w)]
            if title: books[lang].append([title, len(words)])
            for w in re.findall(r"[^\W\d_]+(?:['’][^\W\d_]+)?", t):
                seen[w.lower().replace('’', "'")] += 1
                if w.islower(): low[w.replace('’', "'")] += 1
        # a name is written with a capital letter nearly always; it is no word of the language (German nouns are the exception)
        words = [w for w, k in seen.most_common() if k > 2 and (lang == 'de' or low[w] * 4 >= k or w == 'i' or w.startswith("i'"))][:keep]
        have = set(words)
        words += [w for w in dict.fromkeys(TODAY[lang].split()) if w not in have]
        if lang == 'en': words += lookalikes(folder, words)
        out.append('# ' + lang + '\n' + '\n'.join(words))
        print(lang, len(words), books[lang])
    open(os.path.join(HERE, 'words.txt'), 'w', encoding='utf-8', newline='\n').write('\n'.join(out) + '\n')
    rows = ',\n'.join(' %s: [\n%s\n ]' % (json.dumps(l), ',\n'.join('  ' + json.dumps(b, ensure_ascii=False) for b in v)) for l, v in books.items())
    open(os.path.join(HERE, 'books.json'), 'w', encoding='utf-8', newline='\n').write('{\n' + rows + '\n}\n')


if __name__ == '__main__': main(sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, 'tests', 'texts'))
