title: Chain of responsibility: who can answer?
sum: A request walks from one small check to the next until somebody decides. The idea behind filters in every web server.
words: chain of responsibility pattern handler next link pipeline middleware filter approval validation request stop pass on order
code: - classic classic list
---
A request must pass several checks, or somebody in a row must take it. The **chain of responsibility** pattern gives every check its own class and hangs them **one behind the other**. Each one decides: *I answer*, or *the next one, please*.

> ex: Who has a key?|Anna stands in front of a locked room. They ask Ben. Ben has no key and asks Cara. Cara has one and opens the door. Anna only asked one person, and does not need to know who has which key. If Cara is ill, the question simply goes on to Dev.

## The problem: one method that checks everything
Readers write comments under an article. Before a comment is shown, it must be checked.

```java
String check(String author, String text, int earlier) {
    if (text.isBlank() || text.length() > 200) return "reject";
    for (String w : List.of("idiot", "stupid")) if (text.contains(w)) return "reject";
    if (text.split("http", -1).length - 1 > 2) return "reject";
    if (earlier == 0) return "ask a person";
    // next week: check pictures. In June: no comments at night. For the forum: other rules ...
    return "show";
}
```
```python
def check(author: str, text: str, earlier: int) -> str:
    if not text.strip() or len(text) > 200:
        return "reject"
    if any(w in text for w in ("idiot", "stupid")):
        return "reject"
    if text.count("http") > 2:
        return "reject"
    if earlier == 0:
        return "ask a person"
    # next week: check pictures. In June: no comments at night. For the forum: other rules ...
    return "show"
```

Each new rule makes this method longer. You cannot test one rule alone. And the forum, which needs three of the four rules in another order, has to copy it.

## The pattern
::flow A comment walks along the chain
Comment:c@0,0 | Length:hl@1.1,0 | Words:s@2.2,0 | Links:s@3.3,0
Rejected:bad@2.2,1
A person looks:w@1.1,2 | New author?:s@3.3,2
Shown:ok@3.3,3
Comment > Length
Length > Words
Words > Links
Links > New author?
New author? > A person looks: first comment
New author? > Shown: no, known
Length => Rejected
Words => Rejected
Links => Rejected
::

::uml Each check knows only the next one
abstract Check:hl@1,0 | - next: Check | + then(next): Check | + handle(c): Verdict | # judge(c)*
record Comment@2.3,0 | + author: String | + text: String | + earlier: int
LengthCheck@0,1.2
WordCheck@1,1.2
NewAuthorCheck@2,1.2
Check --> 0..1 Check: next
Check ..> Comment: reads
LengthCheck --|> Check
WordCheck --|> Check
NewAuthorCheck --|> Check
::

The method `handle` is a small [template method](template-method.html): it asks this check first and then goes on. Only `judge` is different in every child.

```java
import java.util.*;

enum Verdict { SHOW, REJECT, ASK_PERSON }

record Comment(String author, String text, int earlier) { }

abstract class Check {
    private Check next;

    Check then(Check next) { this.next = next; return next; }    // to hang them in a row

    final Verdict handle(Comment c) {
        Optional<Verdict> mine = judge(c);
        if (mine.isPresent()) return mine.get();                 // I decide, the chain ends
        return next == null ? Verdict.SHOW : next.handle(c);     // the next one, please
    }

    /** Empty means: nothing wrong from my side. */
    protected abstract Optional<Verdict> judge(Comment c);

    protected static Optional<Verdict> when(boolean caught, Verdict v) {
        return caught ? Optional.of(v) : Optional.empty();
    }
}

class LengthCheck extends Check {
    @Override protected Optional<Verdict> judge(Comment c) {
        return when(c.text().isBlank() || c.text().length() > 200, Verdict.REJECT);
    }
}
class WordCheck extends Check {
    private static final List<String> BAD = List.of("idiot", "stupid");
    @Override protected Optional<Verdict> judge(Comment c) {
        String text = c.text().toLowerCase();
        return when(BAD.stream().anyMatch(text::contains), Verdict.REJECT);
    }
}
class LinkCheck extends Check {
    @Override protected Optional<Verdict> judge(Comment c) {
        return when(c.text().split("http", -1).length - 1 > 2, Verdict.REJECT);
    }
}
class NewAuthorCheck extends Check {
    @Override protected Optional<Verdict> judge(Comment c) {
        return when(c.earlier() == 0, Verdict.ASK_PERSON);
    }
}
```
```python
from abc import ABC, abstractmethod
from dataclasses import dataclass
from enum import Enum, auto
from typing import final

class Verdict(Enum):
    SHOW = auto()
    REJECT = auto()
    ASK_PERSON = auto()

@dataclass(frozen=True)
class Comment:
    author: str
    text: str
    earlier: int

class Check(ABC):
    def __init__(self) -> None:
        self._next: Check | None = None

    def then(self, next_check: "Check") -> "Check":  # to hang them in a row
        self._next = next_check
        return next_check

    @final
    def handle(self, c: Comment) -> Verdict:
        mine = self.judge(c)
        if mine is not None:
            return mine  # I decide, the chain ends
        return self._next.handle(c) if self._next else Verdict.SHOW  # the next one, please

    @abstractmethod
    def judge(self, c: Comment) -> Verdict | None:
        """None means: nothing wrong from my side."""

class LengthCheck(Check):
    def judge(self, c: Comment) -> Verdict | None:
        return Verdict.REJECT if not c.text.strip() or len(c.text) > 200 else None

class WordCheck(Check):
    _BAD = ("idiot", "stupid")
    def judge(self, c: Comment) -> Verdict | None:
        return Verdict.REJECT if any(w in c.text.lower() for w in self._BAD) else None

class LinkCheck(Check):
    def judge(self, c: Comment) -> Verdict | None:
        return Verdict.REJECT if c.text.count("http") > 2 else None

class NewAuthorCheck(Check):
    def judge(self, c: Comment) -> Verdict | None:
        return Verdict.ASK_PERSON if c.earlier == 0 else None
```

Now build the chain and send four comments through it. The caller talks only to the **first** check.

```java
Check first = new LengthCheck();
first.then(new WordCheck()).then(new LinkCheck()).then(new NewAuthorCheck());

List<Comment> comments = List.of(
        new Comment("Anna", "Great article, thank you", 12),
        new Comment("Ben", "This is STUPID", 3),
        new Comment("Cara", "Hello, I am new here", 0),
        new Comment("Dev", "   ", 40));
for (Comment c : comments) System.out.println(c.author() + ": " + first.handle(c));
```
```python
first = LengthCheck()
first.then(WordCheck()).then(LinkCheck()).then(NewAuthorCheck())

comments = [
    Comment("Anna", "Great article, thank you", 12),
    Comment("Ben", "This is STUPID", 3),
    Comment("Cara", "Hello, I am new here", 0),
    Comment("Dev", "   ", 40),
]
for c in comments:
    print(f"{c.author}: {first.handle(c).name}")
```
```text
Anna: SHOW
Ben: REJECT
Cara: ASK_PERSON
Dev: REJECT
```

::useq Ben's comment stops at the second check
app: App | a: LengthCheck | b: WordCheck | d: LinkCheck
0>1: handle(comment)
1>1: judge: nothing
1>2: handle(comment)
2>2: judge: REJECT
2-->1: REJECT
1-->0: REJECT
3: never asked
::

::cells How far does each comment get?
row Anna: Length:ok, Words:ok, Links:ok, Author:ok, SHOW:ok
row Ben: Length:ok, REJECT:hot
row Cara: Length:ok, Words:ok, Links:ok, ASK_PERSON:warm
row Dev: REJECT:hot
::

## Simpler: a list and a loop
You do not need the `next` field. A list of checks and a loop do the same, and everybody understands them at once. In an interview, prefer this form.

```java
import java.util.*;
import java.util.function.Function;

List<Function<String, Optional<String>>> checks = List.of(
        t -> t.isBlank() ? Optional.of("empty") : Optional.empty(),
        t -> t.length() > 200 ? Optional.of("too long") : Optional.empty(),
        t -> t.contains("stupid") ? Optional.of("rude") : Optional.empty());

for (String text : List.of("Nice!", "stupid thing", "")) {
    String result = "show";
    for (var check : checks) {
        Optional<String> problem = check.apply(text);
        if (problem.isPresent()) {
            result = problem.get();                       // the first one decides
            break;
        }
    }
    System.out.println("'" + text + "' -> " + result);
}
```
```python
from collections.abc import Callable

checks: list[Callable[[str], str | None]] = [
    lambda t: "empty" if not t.strip() else None,
    lambda t: "too long" if len(t) > 200 else None,
    lambda t: "rude" if "stupid" in t else None,
]

for text in ["Nice!", "stupid thing", ""]:
    result = "show"
    for check in checks:
        problem = check(text)
        if problem:
            result = problem  # the first one decides
            break
    print(f"'{text}' -> {result}")
```
```text
'Nice!' -> show
'stupid thing' -> rude
'' -> empty
```

## The order matters
Put the **cheap** checks first. Suppose a check for pictures needs 200 ms, and the small checks throw away 400 of 1,000 comments.

::bars Time for 1,000 comments
Slow check first | 1,000 × 200 ms = 200 s | 200 | hot
Small checks first | 600 × 200 ms = 120 s | 120 | good
::

## Two kinds of chains
::stack One decides, or everybody does a part
cols: | First one who can | Everybody does a part
{tcp} What happens | Somebody answers, the chain ends | Each does something and passes it on
{tcp} Example | Help desk, approval of expenses | Web server: write a log, check the login, count requests
{plain} Name in practice | Chain of responsibility | *Middleware* or *filters*
::

::flow The second kind: filters in a web server
Request:c@0,0 | Write a log:s@1.1,0 | Check the login:s@2.3,0 | Count requests:s@2.3,1 | Your code:hl@1.1,1
Request > Write a log
Write a log > Check the login
Check the login > Count requests
Count requests > Your code
::

Java servlets call them *filters*, many Python web frameworks *middleware*. Also here each part may stop the chain: without a login, your code is never reached.

> warn: What if nobody answers?|Decide what happens at the end of the chain: a default ("show"), or an error. Forgetting this is the classic mistake: the request falls out at the end and nobody notices it.

## In design questions
Expenses that need approval (team lead up to 500, boss above), a [logger](design-logger.html) with levels, coupons in a shopping cart, checks before a payment, an ATM that gives large notes first and passes the rest to the smaller ones.

## The official words
| They say | It means |
| **Pipeline** | A row in which everybody does a part |
| **Successor** | The next link in the chain |
| **Short-circuit** | To stop the chain early, because the answer is clear |
| **Validation** | Checking the input against rules |
| **Decoupling** | The sender does not know who will answer |

!! Each handler either answers or passes the request to the next one.
!! The sender knows only the first link. Order and links can change without touching the checks.
!! A list with a loop is the simplest form. Cheap checks come first, and the end needs a default.

?? What does the sender know about the chain?
Only the first handler. Not how many follow and who will answer.
?? What two things can a handler do?
It answers and ends the chain, or it gives the request to the next one.
?? Why should cheap checks come first?
They throw out many requests, so the expensive checks have less to do.
?? What happens when nobody in the chain decides?
You must plan it: a default answer or an error. Otherwise the request disappears without a word.
?? What is the difference to middleware in web servers?
There, usually every part does something and passes the request on. In the classic chain one handler decides.
