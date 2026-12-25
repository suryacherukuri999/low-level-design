title: Design a small search engine
sum: A help centre with thousands of articles and one search box. The trick is as old as the last pages of a cookbook.
words: search engine inverted index tokenizer documents postings ranking TF-IDF score strategy read write lock keyword search low level design
code: search search
---
The task: thousands of texts are in memory, somebody types two or three words, and the best texts come first. The size of Google is not asked here. The interviewer wants a clean index, and a ranking rule that can be exchanged.

> ex: The last pages of a cookbook|You look for all recipes with lemon. You do not read the whole book. You open the last pages, where all words stand in order: "lemon: 14, 52, 87". Somebody made this list **once**, and every reader saves time. A search engine makes the same list. It is called an **inverted index**: not "page → words", but "word → pages".

## Ask
Our example: the help centre of a web shop.

::stack Questions and answers
cols: you ask | answer | what it means for the design
{good} Where are the texts? | "In memory. Each has a number, a title and a text." | a record `Document`
{hot} All words or any of them? | "Any. The best article first." | add points per word
{hot} What is "best"? | "More hits are better, the title counts more. The rule may change." | the rule is an object
{good} Capital letters, commas? | "Must not matter." | one place that cuts a text into words
{tcp} Are articles added while people search? | "Yes, now and then." | many readers, few writers
{warm} Typing mistakes, "delete" and "deleted"? | "Later." | leave out
::

## Name: from texts to a list of places
::stack Four short articles
cols: number | title | text
{tcp} 1 | Change your password | Open the settings. Enter the old password, then the new password.
{tcp} 2 | I cannot log in | You forgot the password? Or is the email wrong? If you forgot both, ask us.
{tcp} 3 | Change your email | Open the settings. Enter the new email and your password.
{tcp} 4 | Delete your account | Open the settings. All your orders are deleted too.
::

Before a word goes into the index, it is cleaned: small letters, no commas, and tiny words like "the" or "your" are dropped, because they stand everywhere.

::cells A part of the index: word, article, points
row password: article 1, 5:hot, :gap, article 2, 1, :gap, article 3, 1
row forgot: article 2, 2:hot
row email: article 2, 1, :gap, article 3, 4:hot
row settings: article 1, 1, :gap, article 3, 1, :gap, article 4, 1
note: A word in the title counts 3, a word in the text counts 1. "Password" in article 1: 3 + 1 + 1 = 5.
::

Why is that so fast? Look at the numbers for 10,000 articles with 500 words each:

::bars Words to look at for one search with two words
read all texts | 10,000 × 500 = 5,000,000 | 5000000 | hot
use the index | 2 lookups | 20000 | good
::

## Draw
::uml The classes
SearchEngine:hl@0,0.4 | - documents: Map | - index: Index | - score: Score | + add(document) | + search(query, limit): List
Index:new@2,0 | - places: Map of word to (number, points) | + add(number, word, points) | + find(word): Map
interface Score:new@2,1.3 | + of(points, withWord, all): double
Words:ok@0,2.2 | + of(text): List $
record Document@2,2.3 | + number: int | + title: String | + text: String
SearchEngine *--> 1 Index
SearchEngine --> 1 Score: ranks with
SearchEngine ..> Words: uses
SearchEngine *--> 0..* Document
::

Four small jobs: `Words` cuts, `Index` finds, `Score` judges, and `SearchEngine` connects them and is the only class the outside world sees. That is a [Facade](facade.html).

> warn: The classic mistake|Clean the query with **exactly the same** code as the texts. If the index holds "password" and the query asks for "Password?", nothing is found. That is why `Words` is one class, used in both places.

::useq search("Forgot password?", 2)
Screen | e: SearchEngine | w: Words | i: Index
0>1: search("Forgot password?", 2)
1>2: of("Forgot password?")
2-->1: forgot, password
1>3: find("forgot")
3-->1: article 2: 2
1>3: find("password")
3-->1: 1: 5, 2: 1, 3: 1
1>1: add the points per article, sort
1-->0: the best 2
::

## Write
```java
import java.util.*;
import java.util.concurrent.locks.*;

record Document(int number, String title, String text) { }
record Hit(String title, double points) { }

interface Score { double of(int points, int withWord, int all); }

class Words {
    private static final Set<String> TINY = Set.of("the", "a", "and", "or", "if", "is",
        "i", "you", "your", "to", "then", "are", "in", "all");

    static List<String> of(String text) {
        return Arrays.stream(text.toLowerCase(Locale.ROOT).split("[^a-z0-9]+"))
            .filter(w -> !w.isEmpty() && !TINY.contains(w)).toList();
    }
}

class Index {
    private final Map<String, Map<Integer, Integer>> places = new HashMap<>();

    void add(int number, String word, int points) {
        places.computeIfAbsent(word, w -> new HashMap<>())
            .merge(number, points, Integer::sum);
    }
    Map<Integer, Integer> find(String word) { return places.getOrDefault(word, Map.of()); }
}

class SearchEngine {
    private static final int TITLE = 3, TEXT = 1;
    private final Map<Integer, Document> documents = new HashMap<>();
    private final Index index = new Index();
    private final ReadWriteLock lock = new ReentrantReadWriteLock();
    private final Score score;

    SearchEngine(Score score) { this.score = score; }

    void add(Document d) {
        lock.writeLock().lock();
        try {
            if (documents.putIfAbsent(d.number(), d) != null)
                throw new IllegalArgumentException("number is taken: " + d.number());
            for (String w : Words.of(d.title())) index.add(d.number(), w, TITLE);
            for (String w : Words.of(d.text())) index.add(d.number(), w, TEXT);
        } finally { lock.writeLock().unlock(); }
    }
    List<Hit> search(String query, int limit) {
        lock.readLock().lock();
        try {
            Map<Integer, Double> total = new HashMap<>();
            for (String word : Words.of(query)) {
                Map<Integer, Integer> found = index.find(word);
                found.forEach((number, points) -> total.merge(number,
                    score.of(points, found.size(), documents.size()), Double::sum));
            }
            return total.entrySet().stream()
                .map(e -> new Hit(documents.get(e.getKey()).title(), e.getValue()))
                .sorted(Comparator.comparingDouble(Hit::points).reversed()
                    .thenComparing(Hit::title))
                .limit(limit).toList();
        } finally { lock.readLock().unlock(); }
    }
}
```
```python
import math
import re
from collections.abc import Callable
from dataclasses import dataclass
from threading import Lock

@dataclass(frozen=True)
class Document:
    number: int
    title: str
    text: str

@dataclass(frozen=True)
class Hit:
    title: str
    points: float

Score = Callable[[int, int, int], float]  # points, articles with the word, all articles

TINY = set("the a and or if is i you your to then are in all".split())

def words_of(text: str) -> list[str]:
    return [w for w in re.findall(r"[a-z0-9]+", text.lower()) if w not in TINY]

class Index:
    def __init__(self) -> None:
        self._places: dict[str, dict[int, int]] = {}

    def add(self, number: int, word: str, points: int) -> None:
        found = self._places.setdefault(word, {})
        found[number] = found.get(number, 0) + points

    def find(self, word: str) -> dict[int, int]:
        return self._places.get(word, {})

class SearchEngine:
    TITLE, TEXT = 3, 1

    def __init__(self, score: Score) -> None:
        self._documents: dict[int, Document] = {}
        self._index = Index()
        self._score = score
        self._lock = Lock()  # Python has no ready read-write lock

    def add(self, d: Document) -> None:
        with self._lock:
            if d.number in self._documents:
                raise ValueError(f"number is taken: {d.number}")
            self._documents[d.number] = d
            for w in words_of(d.title):
                self._index.add(d.number, w, self.TITLE)
            for w in words_of(d.text):
                self._index.add(d.number, w, self.TEXT)

    def search(self, query: str, limit: int) -> list[Hit]:
        with self._lock:
            total: dict[int, float] = {}
            for word in words_of(query):
                found = self._index.find(word)
                for number, points in found.items():
                    more = self._score(points, len(found), len(self._documents))
                    total[number] = total.get(number, 0) + more
            hits = [Hit(self._documents[n].title, p) for n, p in total.items()]
        return sorted(hits, key=lambda h: (-h.points, h.title))[:limit]
```

The score is one line. We try two rules with the same question.

```java
List<Document> articles = List.of(
    new Document(1, "Change your password",
        "Open the settings. Enter the old password, then the new password."),
    new Document(2, "I cannot log in",
        "You forgot the password? Or is the email wrong? If you forgot both, ask us."),
    new Document(3, "Change your email",
        "Open the settings. Enter the new email and your password."),
    new Document(4, "Delete your account",
        "Open the settings. All your orders are deleted too."));

Score count = (points, withWord, all) -> points;
Score rareFirst = (points, withWord, all) -> points * Math.log((double) all / withWord);

for (Score rule : List.of(count, rareFirst)) {
    SearchEngine engine = new SearchEngine(rule);
    articles.forEach(engine::add);
    System.out.println(rule == count ? "count the hits" : "rare words count more");
    for (Hit h : engine.search("Forgot password?", 2))
        System.out.printf(Locale.ROOT, "  %.2f %s%n", h.points(), h.title());
}
```
```python
articles = [
    Document(1, "Change your password",
             "Open the settings. Enter the old password, then the new password."),
    Document(2, "I cannot log in",
             "You forgot the password? Or is the email wrong? If you forgot both, ask us."),
    Document(3, "Change your email",
             "Open the settings. Enter the new email and your password."),
    Document(4, "Delete your account",
             "Open the settings. All your orders are deleted too."),
]

def count(points: int, with_word: int, all_docs: int) -> float:
    return points

def rare_first(points: int, with_word: int, all_docs: int) -> float:
    return points * math.log(all_docs / with_word)

for rule, name in ((count, "count the hits"), (rare_first, "rare words count more")):
    engine = SearchEngine(rule)
    for a in articles:
        engine.add(a)
    print(name)
    for h in engine.search("Forgot password?", 2):
        print(f"  {h.points:.2f} {h.title}")
```
```text
count the hits
  5.00 Change your password
  3.00 I cannot log in
rare words count more
  3.06 I cannot log in
  1.44 Change your password
```

## Why rare words should count more
With simple counting the wrong article wins. "Password" stands in three of four articles, so it says little. "Forgot" stands in only one, so it says a lot. The second rule multiplies the points with a number that is big for rare words: `log(all ÷ articles with the word)`.

::bars The weight of a word in our four articles
forgot, in 1 of 4 | log(4 ÷ 1) = 1.39 | 1.39 | good
email, in 2 of 4 | log(4 ÷ 2) = 0.69 | 0.69 | good
password, in 3 of 4 | log(4 ÷ 3) = 0.29 | 0.29 | warm
in all 4 | log(4 ÷ 4) = 0 | 0 | hot
::

This idea has a name, **TF-IDF** (term frequency, inverse document frequency): how often in this text, times how rare in all texts. Real search engines use a refined form of it, called BM25. In the interview the name and the reason are enough.

## Change: threads
An article is added while somebody searches. Without a lock the search could see half an article, or fail because the map is changing just now. A **read-write lock** fits well: many searches run together, but a writer waits until it is alone. Even faster: build the new index beside the old one, then swap the two, as in [search suggestions](design-autocomplete.html).

::stack What else the interviewer may ask
cols: new wish | what changes
{tcp} Exact phrase "new email" | store the **positions** of a word, then check that they stand side by side
{tcp} Remove or change an article | remember the words of each article, so you know which lists to clean
{tcp} "delete" finds "deleted" | cut word endings, only in `Words`
{good} Page 2 of the results | `search(query, from, limit)`
{warm} Too big for one machine | several engines, each with a part of the articles, one class joins the results
::

## How to say it
> "I turn the texts around: a map from word to the articles that contain it. One class cuts texts into words, and I use it for articles and for queries. The search adds points per article and sorts. How many points a hit gives is a strategy, for example rare words count more. Searches share a read lock, adding takes the write lock."

## The official words
| They say | It means |
| **Tokenizer** | The part that cuts a text into words, here `Words` |
| **Stop words** | Tiny words such as "the" that are dropped |
| **Posting list** | All the places of one word in the index |
| **Stemming** | Cutting off word endings, so that "deleted" finds "delete" |
| **Relevance** | How well a text fits the question |

!! Turn it around: from word to texts. The work is done once, when a text is added.
!! Clean texts and queries with the same code.
!! The ranking rule is an object, so it can change without touching the index.

?? What is an inverted index?
A map from each word to the texts that contain it, usually with the number of hits.
?? Why must the query go through the same word class as the texts?
Otherwise "Password?" in the query and "password" in the index are different words, and nothing is found.
?? Why should a rare word count more?
A word that stands in nearly every text does not help to choose. A word in few texts says much about what is wanted.
?? Which lock fits here, and why?
A read-write lock. There are many searches and few new articles, and searches do not disturb each other.
?? How do you support a search for an exact phrase?
Store the positions of each word in a text, and check that the words stand directly after each other.
