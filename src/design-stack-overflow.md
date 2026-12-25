title: Design a question and answer site
sum: Questions, answers, votes and points. The whole difficulty sits in one word: "one vote per person".
words: stack overflow question answer comment vote upvote downvote reputation points accept tag search low level design
code: qa qa qa
---
People ask questions, others answer, and everybody can vote a post up or down. Good answers bring points to their author. You know such sites, for example Stack Overflow. Most of the design is easy. The votes are the part where interviewers look closely.

> ex: Counting hands|In a meeting somebody asks "who is for it?" and writes "12" on the board. Then Ben changes to "no". Is it 11 now? And did Cara lift a hand twice? A number cannot tell you. A **list with names** can: Ben: yes, Cara: yes, Dev: no. From the list you can always count again.

## Ask
::stack Questions and answers
cols: you ask | answer | what it means for the design
{hot} How often may I vote on a post? | "Once. I may change it or take it back." | store who voted what
{good} On what can I vote and comment? | "On questions and on answers." | both are a `Post`
{hot} What do votes do? | "Up brings the author 10 points, down costs 2." | each change of a vote changes points
{good} May the asker choose a best answer? | "One. It brings 15 points, and it may change." | the question knows the accepted answer
{tcp} How do people find questions? | "By tag or by a word." | one filter method
{warm} Badges, editing, moderators? | "Not now." | leave out
::

## Name: a vote is not a number
::cells Eve changes the vote
row a counter: 12, 11?:hot, 10?:hot
row a list: Anna +1:ok, Ben +1:ok, Eve -1:new
note: With a list there is one entry per person. Changing it means overwriting one entry.
::

So a post holds a **map from person to vote**, +1 or -1. No entry means "did not vote". The score is the sum of the map. "Only once" is now not a rule that somebody has to check: a map cannot hold the same key twice.

## Draw
::uml Step 1: question and answer have much in common
abstract Post:hl@1,0 | + id, author, text | - votes: Map of person to +1 or -1 | - comments: List | + vote(who, value): int | + score(): int
Question@0.2,1.7 | + title: String | + tags: Set | - accepted: Answer | + accept(who, answer) | + answers(): List
Answer@1.8,1.7
record Comment:dim@2.4,0 | + author | + text
Question --|> Post
Answer --|> Post
Post *--> 0..* Comment
Question *--> 0..* Answer: has
::

Is [inheritance](inheritance.html) right here? Ask the question "is an answer a kind of post?" Yes, always, and both really share data and behaviour. Then a common base class is fine.

::uml Step 2: the site keeps the points
Site:hl@0,0 | - posts: Map of id to Post | - points: Map of person to int | + ask(author, title, text, tags) | + answer(author, question, text) | + vote(who, post, value) | + accept(who, question, answer) | + find(filter): List
abstract Post:dim@1.7,0
Site *--> 0..* Post
::

Now the rule for the points. Think of a **change** from an old vote to a new one, not of "voting up" and "voting down":

::stack Points of the author when a vote changes
cols: vote before | vote now | points
{good} none | +1 | +10
{plain} +1 | +1 again | 0, nothing changed
{hot} +1 | -1 | -12, take back 10 and then 2
{tcp} -1 | none | +2, take the -2 back
::

All four rows are one formula: **worth(now) - worth(before)**. With this, `if` lines for each case are not needed.

::useq Eve changes +1 to -1 on Dev's answer
Eve:actor | s: Site | a: Answer of Dev
0>1: vote("Eve", a, -1)
1>2: vote("Eve", -1)
2>2: write -1 over +1
2-->1: before it was +1
1>1: Dev gets -2 - 10 = -12
1-->0: ok
::

## Write: the posts
```java
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.function.Predicate;

record Comment(String author, String text) { }

abstract class Post {
    final int id;
    final String author, text;
    private final Map<String, Integer> votes = new HashMap<>();
    private final List<Comment> comments = new ArrayList<>();

    Post(int id, String author, String text) {
        this.id = id;
        this.author = author;
        this.text = text;
    }
    // value is +1, -1 or 0 for "take it back"; returns the vote before
    synchronized int vote(String who, int value) {
        if (who.equals(author)) throw new IllegalArgumentException("your own post");
        Integer before = value == 0 ? votes.remove(who) : votes.put(who, value);
        return before == null ? 0 : before;
    }
    synchronized int score() {
        return votes.values().stream().mapToInt(Integer::intValue).sum();
    }
    synchronized void comment(Comment c) { comments.add(c); }
}

class Answer extends Post {
    Answer(int id, String author, String text) { super(id, author, text); }
}

class Question extends Post {
    final String title;
    final Set<String> tags;
    private final List<Answer> answers = new ArrayList<>();
    private Answer accepted;

    Question(int id, String author, String title, String text, Set<String> tags) {
        super(id, author, text);
        this.title = title;
        this.tags = tags;
    }
    synchronized void add(Answer a) { answers.add(a); }

    // returns the answer that was accepted before, or null
    synchronized Answer accept(String who, Answer a) {
        if (!who.equals(author)) throw new IllegalArgumentException("only the asker");
        if (!answers.contains(a)) throw new IllegalArgumentException("other question");
        Answer before = accepted;
        accepted = a;
        return before;
    }
    synchronized List<Answer> answers() {       // accepted first, then by score
        return answers.stream().sorted(Comparator
            .comparing((Answer a) -> a != accepted)
            .thenComparing(a -> -a.score())).toList();
    }
}
```
```python
from collections import Counter
from collections.abc import Callable
from dataclasses import dataclass
from itertools import count
from threading import RLock, Thread

@dataclass(frozen=True)
class Comment:
    author: str
    text: str

class Post:
    def __init__(self, id: int, author: str, text: str) -> None:
        self.id = id
        self.author = author
        self.text = text
        self._votes: dict[str, int] = {}
        self._comments: list[Comment] = []
        self._lock = RLock()

    def vote(self, who: str, value: int) -> int:
        """value is +1, -1 or 0 for "take it back"; returns the vote before"""
        if who == self.author:
            raise ValueError("your own post")
        with self._lock:
            before = self._votes.pop(who, 0)
            if value:
                self._votes[who] = value
            return before

    def score(self) -> int:
        with self._lock:
            return sum(self._votes.values())

    def comment(self, c: Comment) -> None:
        with self._lock:
            self._comments.append(c)

class Answer(Post):
    pass

class Question(Post):
    def __init__(self, id: int, author: str, title: str, text: str,
                 tags: set[str]) -> None:
        super().__init__(id, author, text)
        self.title = title
        self.tags = tags
        self._answers: list[Answer] = []
        self._accepted: Answer | None = None

    def add(self, a: Answer) -> None:
        with self._lock:
            self._answers.append(a)

    def accept(self, who: str, a: Answer) -> Answer | None:
        """returns the answer that was accepted before, or None"""
        if who != self.author:
            raise ValueError("only the asker")
        with self._lock:
            if a not in self._answers:
                raise ValueError("other question")
            before, self._accepted = self._accepted, a
            return before

    def answers(self) -> list[Answer]:      # accepted first, then by score
        with self._lock:
            return sorted(self._answers,
                          key=lambda a: (a is not self._accepted, -a.score()))
```

::cells The order of the answers on the page
row score: 3:ok, 7, 4, -1:dim
row why: accepted, most votes, next, last
note: The accepted answer stays on top, even if another one has more votes.
::

## Write: the site and the points
```java
class Site {
    private final Map<Integer, Post> posts = new ConcurrentHashMap<>();
    private final Map<String, Integer> points = new ConcurrentHashMap<>();
    private final AtomicInteger ids = new AtomicInteger();

    Question ask(String author, String title, String text, Set<String> tags) {
        Question q = new Question(ids.incrementAndGet(), author, title, text, tags);
        posts.put(q.id, q);
        return q;
    }
    Answer answer(String author, Question q, String text) {
        Answer a = new Answer(ids.incrementAndGet(), author, text);
        posts.put(a.id, a);
        q.add(a);
        return a;
    }
    void vote(String who, Post p, int value) {
        int before = p.vote(who, value);
        give(p.author, worth(value) - worth(before));
    }
    void accept(String who, Question q, Answer a) {
        Answer before = q.accept(who, a);
        if (before != null) give(before.author, -15);
        give(a.author, 15);
    }
    int points(String who) { return points.getOrDefault(who, 0); }

    List<Question> find(Predicate<Question> wanted) {
        return posts.values().stream().filter(p -> p instanceof Question)
            .map(p -> (Question) p).filter(wanted).toList();
    }
    private void give(String who, int n) { points.merge(who, n, Integer::sum); }
    private static int worth(int vote) { return vote > 0 ? 10 : vote < 0 ? -2 : 0; }
}
```
```python
class Site:
    def __init__(self) -> None:
        self._posts: dict[int, Post] = {}
        self._points: Counter[str] = Counter()
        self._points_lock = RLock()
        self._ids = count(1)

    def ask(self, author: str, title: str, text: str, tags: set[str]) -> Question:
        q = Question(next(self._ids), author, title, text, tags)
        self._posts[q.id] = q
        return q

    def answer(self, author: str, q: Question, text: str) -> Answer:
        a = Answer(next(self._ids), author, text)
        self._posts[a.id] = a
        q.add(a)
        return a

    def vote(self, who: str, p: Post, value: int) -> None:
        before = p.vote(who, value)
        self._give(p.author, worth(value) - worth(before))

    def accept(self, who: str, q: Question, a: Answer) -> None:
        before = q.accept(who, a)
        if before:
            self._give(before.author, -15)
        self._give(a.author, 15)

    def points(self, who: str) -> int:
        return self._points[who]

    def find(self, wanted: Callable[[Question], bool]) -> list[Question]:
        posts = list(self._posts.values())          # a copy: others may add meanwhile
        return [p for p in posts if isinstance(p, Question) and wanted(p)]

    def _give(self, who: str, n: int) -> None:
        with self._points_lock:
            self._points[who] += n

def worth(vote: int) -> int:
    return 10 if vote > 0 else -2 if vote < 0 else 0
```

Look at `accept`: if the same answer is accepted twice, 15 points go and 15 points come. Nothing has to be checked. A few people meet, and then 200 vote at the same time:

```java
Site site = new Site();
Question q = site.ask("Cara", "How do I turn a list around?", "...", Set.of("python"));
Answer bens = site.answer("Ben", q, "Use reversed()");
Answer devs = site.answer("Dev", q, "Write a loop");
site.vote("Anna", devs, 1);
site.vote("Eve", devs, 1);
site.vote("Eve", devs, 1);
System.out.println("Dev: score " + devs.score() + ", points " + site.points("Dev"));
site.vote("Eve", devs, -1);
System.out.println("Dev: score " + devs.score() + ", points " + site.points("Dev"));
site.accept("Cara", q, bens);
for (Answer a : q.answers()) System.out.println(a.author + ": " + a.text);
System.out.println("found: " + site.find(x -> x.tags.contains("python")).size());

Thread[] crowd = new Thread[4];
for (int t = 0; t < 4; t++) {
    int first = t * 50;
    crowd[t] = new Thread(() -> {
        for (int i = first; i < first + 50; i++) site.vote("person " + i, bens, 1);
    });
    crowd[t].start();
}
for (Thread t : crowd) t.join();
System.out.println("Ben: score " + bens.score() + ", points " + site.points("Ben"));
```
```python
site = Site()
q = site.ask("Cara", "How do I turn a list around?", "...", {"python"})
bens = site.answer("Ben", q, "Use reversed()")
devs = site.answer("Dev", q, "Write a loop")
site.vote("Anna", devs, 1)
site.vote("Eve", devs, 1)
site.vote("Eve", devs, 1)
print(f"Dev: score {devs.score()}, points {site.points('Dev')}")
site.vote("Eve", devs, -1)
print(f"Dev: score {devs.score()}, points {site.points('Dev')}")
site.accept("Cara", q, bens)
for a in q.answers():
    print(f"{a.author}: {a.text}")
print("found:", len(site.find(lambda x: "python" in x.tags)))

def vote_from(first: int) -> None:
    for i in range(first, first + 50):
        site.vote(f"person {i}", bens, 1)

crowd = [Thread(target=vote_from, args=(t * 50,)) for t in range(4)]
for t in crowd:
    t.start()
for t in crowd:
    t.join()
print(f"Ben: score {bens.score()}, points {site.points('Ben')}")
```
```text
Dev: score 2, points 20
Dev: score 0, points 8
Ben: Use reversed()
Dev: Write a loop
found: 1
Ben: score 200, points 2015
```

Check the last line: 200 votes × 10 points + 15 for the accepted answer = 2,015.

## Change
Every post has **its own lock**. Votes on two different posts never wait for each other. The points of a person are changed with one "add" step, so it does not matter in which order the votes arrive.

::lanes With "read, add one, write" a vote would be lost
x: 0, 1, 2, 3, 4
lane Anna :: 0-1 reads 7; 2-3 writes 8:ok
lane Ben :: 1-2 reads 7:hot; 3-4 writes 8:hot
mark 4: two votes, but only 8
::

::stack What else the interviewer may ask
cols: new wish | what changes
{good} Points for the question count less | `worth` also gets the kind of post
{tcp} Tell the author about a new answer | a listener, see [Observer](observer.html)
{tcp} "Why do I have 8 points?" | keep a list of point events next to the sum, as in a [bank book](design-inventory.html)
{warm} Edit a post, see old texts | keep the versions, see [Memento](memento.html)
{hot} Millions of questions | finding by tag needs an index: a map from tag to questions
::

## How to say it
> "Question and answer are both posts, so votes and comments live in the base class. A post does not keep a counter but a map from person to vote. So nobody can vote twice, and changing a vote is one write. The points follow from the difference between the old and the new vote. Each post has its own lock, and points are added in one atomic step."

## The official words
| They say | It means |
| **Upvote, downvote** | A vote of +1 or -1 |
| **Reputation** | The points of a person |
| **Lost update** | Two read 7, both write 8, and one vote is gone |
| **Atomic increment** | Adding in one step that nobody can interrupt |
| **Invariant** | A rule that is always true: one person, one vote |
| **Inverted index** | The map from a tag to its questions |

!! Store who voted what. A counter alone cannot undo or check anything.
!! Points are worth(now) minus worth(before): one formula for all cases.
!! One lock per post, so a busy question does not slow down the others.

?? How do you make sure that nobody votes twice?
The votes are a map with the person as key. A second vote overwrites the first one, it can never be added to it.
?? Eve changes a vote from up to down. How many points does the author lose?
12. The 10 points of the up vote are taken back, and the down vote costs 2 more.
?? Why is inheritance fine for Question and Answer?
An answer always is a post, and both share the same data and behaviour: author, text, votes, comments. That is the "is a" test.
?? Why does Post.vote return the old vote?
The site needs old and new vote to work out the points. Reading the old one in a separate call would open a gap in which another vote can slip in.
?? Why one lock per post and not one for the site?
Votes on different posts have nothing to do with each other. With one big lock all users of the site would wait in one line.
