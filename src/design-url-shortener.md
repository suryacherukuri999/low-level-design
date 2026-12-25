title: Design a link shortener
sum: A long address becomes a few signs. Counter or random code, names that people choose, links that end, and a click count that costs nothing.
words: url shortener tinyurl bitly short link alias base62 base 62 encoding counter random hash collision expiration redirect 301 302 analytics clicks strategy repository facade putIfAbsent low level design
code: short short short
---
`https://example.org/maps/graz?zoom=12&layer=bicycle` is too long for a poster. A link shortener gives you `s.example/12x` instead. Whoever opens the short link lands on the long one. The program is small: one map. The interesting question is where the **code** `12x` comes from, so that it is short and never given twice.

> ex: The keys on a telephone|An old telephone has nine large keys for short dialling. Under key 3 stands "Cara". You press 3, the telephone looks at its list and dials the long number. Two rules make it work: under one key stands only one number, and the telephone keeps the list, not you.

## Ask
::stack Questions and answers
cols: you ask | answer | what it means for the design
{hot} How short, and how many links? | "6 or 7 signs, billions of links." | count the possible codes
{hot} May people choose a name? | "Yes, if it is free." | check and take in one step
{good} Do links end? | "After some days, if the owner wants." | an end day, and a clock handed in
{good} Do you want to know how often a link is used? | "Yes, one number per link." | a counter in the link
{tcp} The same long address twice? | "Two links. Each has its own count." | no search by long address
{warm} Users, passwords? | "Not now." | leave out
::

::useq One click
Ben:actor | service: Shortener | page: example.org
0>1: open 12x
1-->0: go to example.org/maps/...
0>2: open the long address
2-->0: the map
::

The answer "go to ..." is called a **redirect**. The service never shows the page itself. It only knows the way.

## Name: where does the code come from?
Take the 10 digits, 26 small and 26 large letters. That makes **62 signs**. A code of 6 signs has 62 × 62 × 62 × 62 × 62 × 62 possible values.

::bars How many codes are there?
scale: log
4 signs | 14.8 million | 14776336
5 signs | 916 million | 916132832
6 signs | 56.8 billion | 56800235584 | good
7 signs | 3.5 trillion | 3521614606208
::

**Way 1: count.** Every link gets the next number, and you write the number with 62 signs instead of 10. This is called **base 62**. Divide by 62 again and again. The remainders are the signs, from the back to the front:

::cells 4000 becomes 12w
row divide: 4000 / 62, 64 / 62, 1 / 62
row result: 64, 1, 0
row remainder: 32, 2, 1
row sign: w:ok, 2:ok, 1:ok
note: Read the signs from right to left: 1, 2, w. The sign for 32 is w, because 10 is a, 11 is b, and so on.
::

**Way 2: roll dice.** Take 6 random signs. If the code is taken already, roll again.

::stack Count or roll?
cols: | count | roll
{good} Given twice? | never | possible, so look first
{good} Length | starts very short | always the same
{hot} Can others guess the next one? | yes, 12x comes after 12w | no
{warm} Several servers | need a shared counter, or a range for each | no problem
::

Both are fine, and both are one method: "give me the next code". So it is a [Strategy](strategy.html).

## Draw
::uml The classes
Shortener:hl@0,0 | - links: Map of code to Link | - today: clock | + shorten(target, days): String | + shorten(target, days, name): String | + open(code): String | + clicks(code): int
Link:ok@1.6,0 | + code, target | + until: day | - clicks: int
interface CodeMaker:new@0,1.8 | + next(): String
Counter@1.1,1.5 | - last: long | + next(): String
RandomCode@1.1,2.6 | - random | + next(): String
Shortener *--> 0..* Link
Shortener --> 1 CodeMaker
Counter ..|> CodeMaker
RandomCode ..|> CodeMaker
::

## Write: the codes
```java
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.*;
import java.util.function.IntSupplier;

interface CodeMaker { String next(); }

class Counter implements CodeMaker {
    static final String SIGNS =
        "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
    private final AtomicLong last;

    Counter(long start) { last = new AtomicLong(start); }

    public String next() { return code(last.incrementAndGet()); }

    static String code(long n) {                        // the number in base 62
        StringBuilder signs = new StringBuilder();
        do {
            signs.append(SIGNS.charAt((int) (n % 62)));
            n /= 62;
        } while (n > 0);
        return signs.reverse().toString();
    }
}

class RandomCode implements CodeMaker {
    private final Random random;
    private final int length;

    RandomCode(Random random, int length) { this.random = random; this.length = length; }

    public String next() {
        StringBuilder signs = new StringBuilder();
        for (int i = 0; i < length; i++)
            signs.append(Counter.SIGNS.charAt(random.nextInt(62)));
        return signs.toString();
    }
}
```
```python
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from random import Random
from threading import Lock
from typing import Protocol

SIGNS = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ"

class CodeMaker(Protocol):
    def next(self) -> str: ...

class Counter:
    def __init__(self, start: int) -> None:
        self._last = start
        self._lock = Lock()

    def next(self) -> str:
        with self._lock:
            self._last += 1
            n = self._last
        return self.code(n)

    @staticmethod
    def code(n: int) -> str:                        # the number in base 62
        signs = ""
        while True:
            signs = SIGNS[n % 62] + signs
            n //= 62
            if n == 0:
                return signs

class RandomCode:
    def __init__(self, random: Random, length: int) -> None:
        self._random = random
        self._length = length

    def next(self) -> str:
        return "".join(self._random.choice(SIGNS) for _ in range(self._length))
```

## Write: the service
```java
class Link {
    final String code, target;
    final int until;                                    // works before this day
    final AtomicInteger clicks = new AtomicInteger();

    Link(String code, String target, int until) {
        this.code = code; this.target = target; this.until = until;
    }
}

class Shortener {
    private final Map<String, Link> links = new ConcurrentHashMap<>();
    private final CodeMaker codes;
    private final IntSupplier today;                    // days, handed in

    Shortener(CodeMaker codes, IntSupplier today) {
        this.codes = codes; this.today = today;
    }

    String shorten(String target, int days) {
        while (true) {                                  // until a code is free
            String code = codes.next();
            if (take(code, target, days)) return code;
        }
    }
    String shorten(String target, int days, String name) {
        if (!name.matches("[0-9a-zA-Z-]{3,30}"))
            throw new IllegalArgumentException("3 to 30 letters, digits or -");
        if (!take(name, target, days))
            throw new IllegalArgumentException(name + " is taken");
        return name;
    }
    private boolean take(String code, String target, int days) {
        Link link = new Link(code, target, today.getAsInt() + days);
        return links.putIfAbsent(code, link) == null;   // look and put in one step
    }
    String open(String code) {
        Link link = links.get(code);
        if (link == null || today.getAsInt() >= link.until)
            throw new NoSuchElementException("no link " + code);
        link.clicks.incrementAndGet();
        return link.target;
    }
    int clicks(String code) { return links.get(code).clicks.get(); }
}
```
```python
class Link:
    def __init__(self, code: str, target: str, until: int) -> None:
        self.code = code
        self.target = target
        self.until = until                          # works before this day
        self.clicks = 0

class Shortener:
    def __init__(self, codes: CodeMaker, today: Callable[[], int]) -> None:
        self._links: dict[str, Link] = {}
        self._codes = codes
        self._today = today                         # days, handed in
        self._lock = Lock()

    def shorten(self, target: str, days: int, name: str | None = None) -> str:
        if name is not None:
            if not (3 <= len(name) <= 30 and all(c in SIGNS + "-" for c in name)):
                raise ValueError("3 to 30 letters, digits or -")
            if not self._take(name, target, days):
                raise ValueError(f"{name} is taken")
            return name
        while True:                                 # until a code is free
            code = self._codes.next()
            if self._take(code, target, days):
                return code

    def _take(self, code: str, target: str, days: int) -> bool:
        with self._lock:                            # look and put in one step
            if code in self._links:
                return False
            self._links[code] = Link(code, target, self._today() + days)
            return True

    def open(self, code: str) -> str:
        with self._lock:
            link = self._links.get(code)
            if link is None or self._today() >= link.until:
                raise KeyError(f"no link {code}")
            link.clicks += 1
            return link.target

    def clicks(self, code: str) -> int:
        with self._lock:
            return self._links[code].clicks
```

Why is there a loop in `shorten`, even with the counter? Somebody may have chosen the **name** `12z`, and one day the counter arrives at `12z`. Then the loop simply takes the next one.

```java
int[] today = {0};
Shortener service = new Shortener(new Counter(4000), () -> today[0]);
String map = service.shorten("https://example.org/maps/graz?zoom=12", 30);
System.out.println(map + " " + service.shorten("https://example.org/cv/anna.pdf", 30));
System.out.println(service.open(map));
service.open(map);
System.out.println("clicks: " + service.clicks(map));

service.shorten("https://example.org/party", 7, "party");
service.shorten("https://example.org/zebra", 7, "12z");
try { service.shorten("https://example.org/other", 7, "party"); }
catch (IllegalArgumentException e) { System.out.println(e.getMessage()); }
System.out.println("after 12y comes " + service.shorten("https://example.org/a", 30));
today[0] = 7;
try { service.open("party"); }
catch (NoSuchElementException e) { System.out.println("on day 7: " + e.getMessage()); }

Shortener dice = new Shortener(new RandomCode(new Random(), 6), () -> 0);
Set<String> codes = ConcurrentHashMap.newKeySet();
AtomicInteger names = new AtomicInteger();
try (ExecutorService pool = Executors.newFixedThreadPool(8)) {
    for (int i = 0; i < 1000; i++) {
        pool.submit(() -> codes.add(dice.shorten("https://example.org", 1)));
        pool.submit(() -> {
            dice.shorten("https://example.org", 1, "sale");
            names.incrementAndGet();                    // not reached if the name is taken
        });
    }
}
System.out.println(codes.size() + " different codes, sale was given " + names + " time");
```
```python
today = [0]
service = Shortener(Counter(4000), lambda: today[0])
map_link = service.shorten("https://example.org/maps/graz?zoom=12", 30)
print(map_link, service.shorten("https://example.org/cv/anna.pdf", 30))
print(service.open(map_link))
service.open(map_link)
print("clicks:", service.clicks(map_link))

service.shorten("https://example.org/party", 7, "party")
service.shorten("https://example.org/zebra", 7, "12z")
try:
    service.shorten("https://example.org/other", 7, "party")
except ValueError as error:
    print(error)
print("after 12y comes", service.shorten("https://example.org/a", 30))
today[0] = 7
try:
    service.open("party")
except KeyError as error:
    print("on day 7:", error.args[0])

dice = Shortener(RandomCode(Random(), 6), lambda: 0)
with ThreadPoolExecutor(8) as pool:
    codes = [pool.submit(dice.shorten, "https://example.org", 1) for _ in range(1000)]
    names = [pool.submit(dice.shorten, "https://example.org", 1, "sale")
             for _ in range(1000)]
given = sum(n.exception() is None for n in names)
print(f"{len({c.result() for c in codes})} different codes, sale was given {given} time")
```
```text
12x 12y
https://example.org/maps/graz?zoom=12
clicks: 2
party is taken
after 12y comes 12A
on day 7: no link party
1000 different codes, sale was given 1 time
```

## Change: two people want the name "sale"
::lanes First look, then put: both think it is free
x: 0, 1, 2, 3, 4
lane Anna :: 0-1 is it free? yes; 2-3 put my link:ok
lane Ben :: 1-2 is it free? yes; 3-4 put my link:hot
mark 4: Ben's link has replaced Anna's
::

Now everybody who clicks on Anna's poster lands on Ben's page. The cure is **one** step that looks and puts: `putIfAbsent` in Java, a lock around both lines in Python, a unique key in a database. The click count has the same problem. `clicks++` is really three steps, so we use an [atomic counter](locks.html).

::stack What else the interviewer may ask
cols: new wish | what changes
{good} The same long address should give the same code | a second map from long to short. Both maps change under one lock
{good} Links must survive a restart | hide the map behind an interface, see [Repository](repository.html)
{tcp} Clicks by country and day | send an event for each click to listeners, and count later, see [Observer](observer.html)
{warm} Nobody may guess the links | random codes from a **secure** generator, 8 signs or more. A counter is a gift for curious people
{hot} Bad people hide bad pages behind short links | a check of the address before the link is made
::

> note: A redirect has two kinds. **301** says "moved for ever". The browser may remember it and never ask you again, so you lose clicks. **302** says "for now". Then every click comes to you. If you want to count, take 302.

## How to say it
> "The core is a map from code to link. The code comes from a strategy: a counter written in base 62, which never repeats but can be guessed, or a random code, which needs a check. Six signs give 56 billion codes. I store with put if absent, so a code or a chosen name is never given twice, even with many threads. A link has an end day, checked when it is opened, with a clock that is passed in. Clicks are atomic, and the redirect is a 302 because we count."

## The official words
| They say | It means |
| **Custom alias** | The name that somebody chooses for a link |
| **Collision** | The same code comes twice |
| **Expiration** | The day on which a link ends |
| **Analytics** | Counting who clicks, when and from where |
| **Race condition** | Two people both think that the name is free |
| **Read-heavy** | Many more clicks than new links |

!! 62 signs, 6 places, 56.8 billion codes. Count the possibilities before you choose a length.
!! Counter: never twice, but easy to guess. Random: hard to guess, but look before you put.
!! Look and put must be one step, or two people get the same name.

?? What does base 62 mean?
You write a number with 62 signs: ten digits, 26 small and 26 large letters. So the text gets shorter: 4000 becomes 12w.
?? Why can the counter still meet a code that is taken?
People may choose their own names, and a name can look like a counter code. The loop then takes the next one.
?? Two people want the name "sale" in the same moment. How do you decide?
With one step that looks and puts, for example `putIfAbsent`. The second one gets "taken".
?? When is an old link found to be over?
When somebody opens it. The service compares today with the end day. A job may delete old links later to save room.
?? 301 or 302, if you want to count clicks?
302. After a 301 the browser may remember the way and not ask you again.
