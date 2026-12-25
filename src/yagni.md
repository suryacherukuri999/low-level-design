title: YAGNI: do not build it yet
sum: You Aren't Gonna Need It: what a feature costs that nobody asked for, and which few things deserve thought early.
words: yagni you aren't gonna need it speculative generality future proof over-engineering extreme programming premature feature extension point minimal
code: big small later
---
**YAGNI** means *You Aren't Gonna Need It*. Do not build something today only because it **might** be useful one day. Build it on the day you really need it. The rule comes from *Extreme Programming*, a way of working from the late 1990s.

> ex: The suitcase|You fly to the sea for three days. "Maybe it will snow", so you pack a winter coat. "Maybe we climb a mountain", so you pack a rope. Now the suitcase weighs 28 kilos, you pay extra, and you swim in the sea every day.

## The problem: prepared for everything
Anna writes a small program for a wedding: a guest list with names and "comes" or "does not come". While writing, a question comes up: what if it is used for several weddings? What if somebody wants another language? A PDF? A plug-in system?

```java
import java.util.*;

class BigGuestList {
    private final Map<String, Map<String, Boolean>> byEvent = new HashMap<>();
    private final Locale language;
    private final String exportFormat;        // "pdf", "xml", "csv": none is written
    private final List<Runnable> plugins;     // always empty

    BigGuestList(Locale language, String exportFormat, List<Runnable> plugins) {
        this.language = language;
        this.exportFormat = exportFormat;
        this.plugins = plugins;
    }

    void answer(String event, String guest, boolean comes) {
        byEvent.computeIfAbsent(event, e -> new TreeMap<>()).put(guest, comes);
        plugins.forEach(Runnable::run);
    }

    long coming(String event) {
        Map<String, Boolean> answers = byEvent.getOrDefault(event, Map.of());
        return answers.values().stream().filter(c -> c).count();
    }

    String settings() { return language + "/" + exportFormat; }
}

BigGuestList big = new BigGuestList(Locale.ENGLISH, "pdf", List.of());
big.answer("wedding", "Ben", true);
System.out.println(big.coming("wedding"));
```
```python
from typing import Callable

class BigGuestList:
    def __init__(self, language: str, export_format: str,
                 plugins: list[Callable[[], None]]) -> None:
        self._by_event: dict[str, dict[str, bool]] = {}
        self._language = language
        self._export_format = export_format   # "pdf", "xml", "csv": none is written
        self._plugins = plugins               # always empty

    def answer(self, event: str, guest: str, comes: bool) -> None:
        self._by_event.setdefault(event, {})[guest] = comes
        for plugin in self._plugins:
            plugin()

    def coming(self, event: str) -> int:
        return sum(self._by_event.get(event, {}).values())

    def settings(self) -> str:
        return f"{self._language}/{self._export_format}"

big = BigGuestList("en", "pdf", [])
big.answer("wedding", "Ben", True)
print(big.coming("wedding"))
```
```text
1
```

Every caller must now invent a language, a format and a list of plug-ins. Three of four ideas are not even finished. What the wedding needs is this:

```java
import java.util.*;

class GuestList {
    private final Map<String, Boolean> answers = new TreeMap<>();

    void answer(String guest, boolean comes) { answers.put(guest, comes); }
    long coming() { return answers.values().stream().filter(c -> c).count(); }
}

GuestList list = new GuestList();
list.answer("Ben", true);
list.answer("Cara", false);
list.answer("Dev", true);
System.out.println(list.coming());
```
```python
class GuestList:
    def __init__(self) -> None:
        self._answers: dict[str, bool] = {}

    def answer(self, guest: str, comes: bool) -> None:
        self._answers[guest] = comes

    def coming(self) -> int:
        return sum(self._answers.values())

guests = GuestList()
guests.answer("Ben", True)
guests.answer("Cara", False)
guests.answer("Dev", True)
print(guests.coming())
```
```text
2
```

::uml Asked for, and dreamed of
GuestList:ok@0,0 | - answers: Map | + answer(guest, comes) | + coming(): int
BigGuestList:bad@1.3,0 | - byEvent: Map | !- language: Locale | !- exportFormat: String | !- plugins: List | + answer(event, guest, comes) | + coming(event): int
::

## Four prices of a feature that nobody asked for
::steps You pay four times
Build it | Hours of work that the real task does not get | now
Wait for it | The part that people need comes later | now
Carry it | Everybody reads it, tests it and works around it | every day
Repair it | When the need really comes, it usually looks different from what you guessed | later
::

::lanes Two teams, the same wedding
x: week 1, week 2, week 3, week 4, week 5
lane Simple :: 0-1 guest list:ok; 1-2 in use, first wishes:cool; 2-3 photo per guest:ok
lane Prepared :: 0-1 guest list:ok; 1-2 languages:hot; 2-3 plug-ins:hot; 3-4 in use:cool
mark 1: first team is done
::

After week two the first team knows what the guests really want: a photo beside each name. Nobody had thought of that. **Real users show you the future better than your guesses.**

## What are the chances?
Say you have ten ideas for "later". The numbers below are only an example, but most teams know the pattern:

::bars Ten ideas for later, one year on
never needed | 6 | 6 | hot
needed, but quite different | 3 | 3 | warm
needed exactly like that | 1 | 1 | good
::

So nine of ten times it was better to wait.

## What about "but then it is expensive to change"?
That is the honest question. The answer: **keep the code easy to change, instead of guessing the change.** Small classes, clear names, tests and one home for every rule cost little and help with *every* future.

Suppose two weeks later the second wedding arrives. How big is the change?

```java
import java.util.*;

class Wedding {
    private final Map<String, Boolean> answers = new TreeMap<>();
    void answer(String guest, boolean comes) { answers.put(guest, comes); }
    long coming() { return answers.values().stream().filter(c -> c).count(); }
}

class Planner {
    private final Map<String, Wedding> weddings = new TreeMap<>();
    Wedding wedding(String name) {
        return weddings.computeIfAbsent(name, n -> new Wedding());
    }
}

Planner planner = new Planner();
planner.wedding("Anna").answer("Ben", true);
planner.wedding("Eve").answer("Dev", false);
long first = planner.wedding("Anna").coming(), second = planner.wedding("Eve").coming();
System.out.println(first + " " + second);
```
```python
class Wedding:
    def __init__(self) -> None:
        self._answers: dict[str, bool] = {}

    def answer(self, guest: str, comes: bool) -> None:
        self._answers[guest] = comes

    def coming(self) -> int:
        return sum(self._answers.values())

class Planner:
    def __init__(self) -> None:
        self._weddings: dict[str, Wedding] = {}

    def wedding(self, name: str) -> Wedding:
        return self._weddings.setdefault(name, Wedding())

planner = Planner()
planner.wedding("Anna").answer("Ben", True)
planner.wedding("Eve").answer("Dev", False)
print(planner.wedding("Anna").coming(), planner.wedding("Eve").coming())
```
```text
1 0
```

::uml The second wedding arrives: one new class, the old one untouched
Planner:new@0,0 | - weddings: Map | + wedding(name): Wedding
Wedding:dim@1.3,0 | - answers: Map | + answer(guest, comes) | + coming(): int
Planner *-- * Wedding: one per name
::

One small class around the old one. The old class only got a better name. Waiting cost nothing.

## The few things that deserve early thought
Some decisions are like concrete: once they are dry, changing them hurts. Think about these **before** you start. Thinking is not the same as building.

::stack Easy to change later, or not?
cols: Decision | Later change | So
{good} One more export format, one more message | Easy: a new class | Wait
{good} An interface for a second kind | Easy: 10 minutes | Wait
{warm} How you identify things (id or name) | Hard: it is stored everywhere | Decide well today
{warm} Money as whole cents or as 4.90 | Hard: old data is already wrong | Decide well today
{hot} A public interface that other companies use | Very hard: they must all change | Decide very well today
::

::activity Should I build it now?
s:start@0,0
Did somebody ask for it?:d@1,0 | Build it:ok@2,0
Is it very hard to change later?:d@1,1 | Write it on the "later" list:hl@2,1
Think, decide, keep a place free:ok@1,2
s > Did somebody ask for it?
Did somebody ask for it? > Build it: yes
Did somebody ask for it? > Is it very hard to change later?: no
Is it very hard to change later? > Write it on the "later" list: no
Is it very hard to change later? > Think, decide, keep a place free: yes
::

> warn: YAGNI is no excuse for bad code|It is about **features**, not about quality. Tests, clear names, checks of the input and small classes are needed today.

## In an interview
At the beginning you agree with the interviewer on a list: what is in, what is out. YAGNI is your reason for the "out" part. A good sentence: "I leave the PDF export out. If we need it, it becomes one new class that reads the list. Is that fine?" Usually the answer is yes, and you have won ten minutes.

## The official words
| They say | It means |
| **Speculative generality** | Code for cases that only might come |
| **Overengineering** | Building much more than the task needs |
| **Extension point** | The place where a new kind can be plugged in later |
| **Minimum viable product (MVP)** | The smallest version that people can already use |
| **Scope creep** | The task grows and grows, although nobody decided it |

!! I build what the requirements ask for today and keep the code easy to change.
!! A feature that nobody asked for costs four times: building, waiting, carrying and repairing.
!! I think early only about things that are hard to change later: ids, money and public interfaces.

?? What does YAGNI say?
Do not build something because it might be needed one day. Build it when it is needed.
?? Why is an unused feature not free, even if it is finished?
Everybody has to read, test and maintain it, and it makes every other change harder.
?? How do you prepare for the future without building it?
Keep the code easy to change: small classes, clear names, tests, each rule in one place.
?? Which decisions deserve early thought?
Those that are hard to change later, for example how things are identified, how money is stored, and public interfaces for others.
?? How are KISS and YAGNI different?
KISS is about how you build something: as simply as possible. YAGNI is about whether you build it at all, now.
