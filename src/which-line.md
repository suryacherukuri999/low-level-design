title: Which line is it? A practice page
sum: All six lines side by side, the signs in the code that give them away, and a small music school to practise with.
words: relationship lines arrows compare aggregation vs composition association dependency inheritance realization practice exercise cheat sheet has-a is-a uses-a which arrow
---
You know the six connections now. In an interview you must choose one in a few seconds. This page puts them side by side, shows how to recognise them in code, and then lets you practise.

> ex: Your family and your neighbours|You **are** a child of your parents. You **own** your teeth, they are yours alone. You **belong to** a sports club, which goes on without you. You **know** your neighbour. And the taxi driver you need for ten minutes and never see again. Five kinds of ties between you and others, from tight to loose.

## All six on one page
::uml From loose to tight
Taxi@1,0 | Neighbour@1,1 | Player@1,2 | Room@1,3 | Animal@1,4
Traveller@0,0 | Person@0,1 | Club@0,2 | House@0,3 | Dog@0,4
interface Swimmer@1,5 | Duck@0,5
Traveller ..> Taxi: uses for a moment
Person --> Neighbour: knows
Club o-- * Player: has
House *-- * Room: owns
Dog --|> Animal: is a
Duck ..|> Swimmer: can work as
::

::stack The same six in words
cols: Line | Name | Sentence | In the code
{plain} dashed arrow | [Dependency](dependency.html) | "uses for a moment" | only as an input, a result or a local variable
{plain} plain line or arrow | [Association](association.html) | "knows" | a field, the object comes from outside
{plain} empty diamond | [Aggregation](aggregation.html) | "has members" | a list, the objects come from outside
{plain} filled diamond | [Composition](composition.html) | "owns its parts" | a field or list, the objects are made inside
{plain} white triangle, solid | [Inheritance](inheritance.html) | "is a kind of" | `extends`, the class in brackets
{plain} white triangle, dashed | [Realization](realization.html) | "keeps the promise of" | `implements`, a parent with only abstract methods
::

> tip: Two families of signs|**Triangle** = the two *classes* are related (is a, can do). **Diamond or arrow** = the *objects* are connected (has, knows, uses). First decide the family, then the exact sign.

::activity Six lines, four questions
s:start@0,0
Is it "X is a Y" or "X can do Y"?:d@1,0 | Triangle: solid for a class, dashed for an interface:ok@2,0
Does X keep Y in a field?:d@1,1 | Dashed arrow:ok@2,1
Is Y a part of X?:d@1,2 | Plain line:ok@2,2
Does Y die with X?:d@1,3 | Empty diamond:ok@2,3
Filled diamond:ok@1,4
s > Is it "X is a Y" or "X can do Y"?
Is it "X is a Y" or "X can do Y"? > Triangle: solid for a class, dashed for an interface: yes
Is it "X is a Y" or "X can do Y"? > Does X keep Y in a field?: no
Does X keep Y in a field? > Dashed arrow: no
Does X keep Y in a field? > Is Y a part of X?: yes
Is Y a part of X? > Plain line: no
Is Y a part of X? > Does Y die with X?: yes
Does Y die with X? > Empty diamond: no
Does Y die with X? > Filled diamond: yes
::

## See it in the code
Here is one class of a music school. Every line hides one connection. Can you name them before you look at the picture below?

```java
import java.util.*;

interface Tunable { void tune(); }
record Pupil(String name) {}
record Metronome(int beats) {}
record StringPart(char note) {}

abstract class Instrument {
    abstract String sound();
}

class Violin extends Instrument implements Tunable {
    private final List<StringPart> strings = new ArrayList<>();
    private Pupil player;

    Violin() { for (char note : "GDAE".toCharArray()) strings.add(new StringPart(note)); }

    void lendTo(Pupil p) { player = p; }
    void practise(Metronome m) {
        System.out.println(player.name() + " plays " + m.beats() + " beats a minute");
    }
    @Override public void tune() { System.out.println(strings.size() + " strings tuned"); }
    @Override String sound() { return "soft"; }
}

class Orchestra {
    private final List<Pupil> members = new ArrayList<>();
    void join(Pupil p) { members.add(p); }
}

Violin violin = new Violin();
violin.lendTo(new Pupil("Dev"));
violin.tune();
violin.practise(new Metronome(80));
```
```python
from abc import ABC, abstractmethod
from dataclasses import dataclass

class Tunable(ABC):
    @abstractmethod
    def tune(self) -> None: ...

@dataclass(frozen=True)
class Pupil:
    name: str

@dataclass(frozen=True)
class Metronome:
    beats: int

@dataclass(frozen=True)
class StringPart:
    note: str

class Instrument(ABC):
    @abstractmethod
    def sound(self) -> str: ...

class Violin(Instrument, Tunable):
    def __init__(self) -> None:
        self._strings = [StringPart(note) for note in "GDAE"]
        self._player: Pupil | None = None

    def lend_to(self, p: Pupil) -> None:
        self._player = p

    def practise(self, m: Metronome) -> None:
        who = self._player.name if self._player else "nobody"
        print(f"{who} plays {m.beats} beats a minute")

    def tune(self) -> None:
        print(f"{len(self._strings)} strings tuned")

    def sound(self) -> str:
        return "soft"

class Orchestra:
    def __init__(self) -> None:
        self._members: list[Pupil] = []

    def join(self, p: Pupil) -> None:
        self._members.append(p)

violin = Violin()
violin.lend_to(Pupil("Dev"))
violin.tune()
violin.practise(Metronome(80))
```
```text
4 strings tuned
Dev plays 80 beats a minute
```

::note Read the clues
new StringPart(...) in the constructor || Made inside, private, never handed out: **composition**. Violin ◆ StringPart
lendTo(Pupil p) { player = p; } || Comes from outside, kept in a field: **association**. Violin → Pupil
practise(Metronome m) || Only an input, not kept: **dependency**. Violin ⇢ Metronome
extends Instrument || **Inheritance**. Violin is an instrument
implements Tunable || **Realization**. Violin can be tuned
members.add(p) || A group of objects from outside: **aggregation**. Orchestra ◇ Pupil
::

::uml The solution: all six lines in one school
abstract Instrument@0,0 | + sound(): String * | interface Tunable@1,0 | + tune()
Violin:hl@0.5,1 | - strings: List | - player: Pupil | + practise(metronome)
StringPart@0,2 | - note: char | Metronome@1,2 | - beats: int
Pupil@2,1 | - name: String
Orchestra@2,0 | - members: List | + join(pupil)
Violin --|> Instrument
Violin ..|> Tunable
Violin *-- 4 StringPart: owns
Violin ..> Metronome: uses
Violin --> 0..1 Pupil: is played by
Orchestra o-- * Pupil: has
::

## Now you: eight pairs
Cover the right side with your hand. Say the line and the reason aloud.

::stack Eight pairs, eight answers
cols: Pair | Line | Reason
{plain} Shopping cart and its lines | Composition | The cart makes the lines, they mean nothing without it
{plain} Cart line and product | Association | The product lives in the shop
{plain} Taxi ride and driver | Association | Both exist without each other, the ride keeps the driver
{plain} Team and players | Aggregation | A group of people who go on without it
{plain} Bill and printer | Dependency | Needed once, not kept
{plain} Savings account and account | Inheritance | It is a kind of account
{plain} Card payment and "way to pay" | Realization | It keeps a promise
{plain} Chess board and chess piece | Composition or aggregation | Say your view: the board sets up the pieces, so I say composition
::

## Typical mistakes
::stack What interviewers see often
cols: Mistake | Better
{hot} The triangle at the wrong end | It touches the parent or the interface, never the child
{hot} The diamond at the wrong end | It touches the whole, never the part
{hot} Inheritance for "has": `class Car extends Engine` | A field: the car has an engine
{warm} Every line is a composition | Ask: who made it? Does it die too?
{warm} Two minutes of thinking about ◇ or ◆ | Draw a plain line, say it in words, go on
::

!! Triangle means the classes are related, diamond or arrow means the objects are connected.
!! If the object is made inside and never leaves, it is composition. If it comes from outside and stays in a field, it is an association.
!! If I hesitate, I draw a plain line and say aloud who creates the part and what happens to it at the end.

?? An object is only an input of one method. Which line is that?
A dependency, the dashed arrow.
?? An object is created in the constructor and never given out. Which line?
Composition, the filled diamond at the whole.
?? At which end does the triangle stand?
At the parent class or at the interface.
?? What do the diamonds have in common?
Both say "whole and part". Filled: the part belongs to one whole and ends with it. Empty: the part can live without it and can be shared.
?? You are not sure if it is aggregation or association. What do you do?
Draw a plain line and explain in words who creates the object and who may share it.
