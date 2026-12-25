title: Abstract factory: parts that belong together
sum: How to make whole families of objects that match, and why a new family is easy but a new part is not.
words: abstract factory pattern family of related objects theme kit factory of factories product variant matrix difference factory method
code: bad good
---
A [factory](factory-method.html) makes one kind of thing. Sometimes you need **several things that must match**: a chair, a table and a lamp in the same style. An **abstract factory** is one object that makes the whole family. Choose the factory once, and everything that comes out of it fits together.

> ex: A party in a box|You can buy a box "pirates" or a box "space". In each box there is an invitation, a hat and a cake. Everything in the box has the same theme. If you bought the parts one by one, a guest might sit there with a pirate hat in front of a rocket cake.

## The problem: mixed families
A party service writes the choice into every place where something is made.

```java
class PartyService {
    String plan(String theme) {
        String invitation = theme.equals("pirates") ? "treasure map" : "rocket ticket";
        String hat = theme.equals("pirates") ? "pirate hat" : "space helmet";
        String cake = theme.equals("pirate") ? "ship cake" : "planet cake";    // oh!
        return invitation + ", " + hat + ", " + cake;
    }
}

System.out.println(new PartyService().plan("pirates"));
```
```python
class PartyService:
    def plan(self, theme: str) -> str:
        invitation = "treasure map" if theme == "pirates" else "rocket ticket"
        hat = "pirate hat" if theme == "pirates" else "space helmet"
        cake = "ship cake" if theme == "pirate" else "planet cake"  # oh!
        return f"{invitation}, {hat}, {cake}"

print(PartyService().plan("pirates"))
```
```text
treasure map, pirate hat, planet cake
```

::cells One missing letter in the third line of the code
row Wanted: treasure map, pirate hat, ship cake
row Got: treasure map:ok, pirate hat:ok, planet cake:hot
note: nobody notices it before the party
::

One missing letter, and the pirates eat a planet. The choice "which theme?" was made three times. It should be made **once**.

::tables Every column must stay in one family
[families] part, pirates, space
invitation, treasure map, rocket ticket
hat, pirate hat, space helmet
cake, ship cake, planet cake
::

## The idea
Two directions meet here: **parts** (invitation, hat, cake) and **families** (pirates, space). The interface of the factory has one method for each part. Each family has one factory class.

::uml One factory for each family
PartyService@0,0 | - kit: PartyKit | + plan(guests): String
interface PartyKit:hl@1.5,0 | + invitation(name): String | + hat(): Hat | + cake(guests): Cake
PirateKit@1,1 | SpaceKit@2,1
PartyService --> PartyKit
PirateKit ..|> PartyKit
SpaceKit ..|> PartyKit
::

::uml The parts have interfaces too
interface Hat@0.5,0 | + look(): String
PirateHat@0,1 | SpaceHelmet@1,1
interface Cake@2.5,0 | + describe(): String
ShipCake@2,1 | PlanetCake@3,1
PirateHat ..|> Hat
SpaceHelmet ..|> Hat
ShipCake ..|> Cake
PlanetCake ..|> Cake
::

```java
interface Hat { String look(); }
interface Cake { String describe(); }

record PirateHat() implements Hat {
    @Override public String look() { return "black hat with a skull"; }
}
record SpaceHelmet() implements Hat {
    @Override public String look() { return "silver helmet"; }
}
record ShipCake(int slices) implements Cake {
    @Override public String describe() { return "ship cake, " + slices + " slices"; }
}
record PlanetCake(int slices) implements Cake {
    @Override public String describe() { return "planet cake, " + slices + " slices"; }
}

interface PartyKit {                                       // the abstract factory
    String invitation(String name);
    Hat hat();
    Cake cake(int guests);
}

class PirateKit implements PartyKit {
    @Override public String invitation(String name) { return "Ahoy " + name + "!"; }
    @Override public Hat hat() { return new PirateHat(); }
    @Override public Cake cake(int guests) { return new ShipCake(guests + 2); }
}

class SpaceKit implements PartyKit {
    @Override public String invitation(String name) { return "Countdown, " + name + "!"; }
    @Override public Hat hat() { return new SpaceHelmet(); }
    @Override public Cake cake(int guests) { return new PlanetCake(guests + 2); }
}

class PartyService {
    private final PartyKit kit;
    PartyService(PartyKit kit) { this.kit = kit; }

    void plan(String... guests) {
        for (String g : guests) {
            System.out.println(kit.invitation(g) + " You get a " + kit.hat().look());
        }
        System.out.println(kit.cake(guests.length).describe());
    }
}

new PartyService(new PirateKit()).plan("Anna", "Ben");
new PartyService(new SpaceKit()).plan("Cara");
```
```python
from abc import ABC, abstractmethod
from dataclasses import dataclass

class Hat(ABC):
    @abstractmethod
    def look(self) -> str: ...

class Cake(ABC):
    @abstractmethod
    def describe(self) -> str: ...

class PirateHat(Hat):
    def look(self) -> str:
        return "black hat with a skull"

class SpaceHelmet(Hat):
    def look(self) -> str:
        return "silver helmet"

@dataclass(frozen=True)
class ShipCake(Cake):
    slices: int

    def describe(self) -> str:
        return f"ship cake, {self.slices} slices"

@dataclass(frozen=True)
class PlanetCake(Cake):
    slices: int

    def describe(self) -> str:
        return f"planet cake, {self.slices} slices"

class PartyKit(ABC):  # the abstract factory
    @abstractmethod
    def invitation(self, name: str) -> str: ...

    @abstractmethod
    def hat(self) -> Hat: ...

    @abstractmethod
    def cake(self, guests: int) -> Cake: ...

class PirateKit(PartyKit):
    def invitation(self, name: str) -> str:
        return f"Ahoy {name}!"

    def hat(self) -> Hat:
        return PirateHat()

    def cake(self, guests: int) -> Cake:
        return ShipCake(guests + 2)

class SpaceKit(PartyKit):
    def invitation(self, name: str) -> str:
        return f"Countdown, {name}!"

    def hat(self) -> Hat:
        return SpaceHelmet()

    def cake(self, guests: int) -> Cake:
        return PlanetCake(guests + 2)

class PartyService:
    def __init__(self, kit: PartyKit) -> None:
        self._kit = kit

    def plan(self, *guests: str) -> None:
        for g in guests:
            print(f"{self._kit.invitation(g)} You get a {self._kit.hat().look()}")
        print(self._kit.cake(len(guests)).describe())

PartyService(PirateKit()).plan("Anna", "Ben")
PartyService(SpaceKit()).plan("Cara")
```
```text
Ahoy Anna! You get a black hat with a skull
Ahoy Ben! You get a black hat with a skull
ship cake, 4 slices
Countdown, Cara! You get a silver helmet
planet cake, 3 slices
```

`PartyService` never says "pirate" or "space". It cannot mix, because it has only **one** kit.

::useq One kit answers all questions
Main:actor | s: PartyService | kit: PirateKit
0>1: new PartyService(kit)
1-->0: ready
0>1: plan("Anna")
1>2: invitation("Anna")
2-->1: "Ahoy Anna!"
1>2: hat()
2-->1: a PirateHat
1>2: cake(1)
2-->1: a ShipCake
1-->0: done
::

## Easy in one direction, hard in the other
This is the favourite question about this pattern.

::flow A new family is one new class, a new part opens every class
zone New family: dinosaurs@0,0,1,0
zone New part: music@0,1,1.3,3
DinoKit:ok@0,0 | nothing else changes:t@1,0
PartyKit:x@0,2 | PirateKit:x@1.3,1 | SpaceKit:x@1.3,2 | PartyService:x@1.3,3
PartyKit > PirateKit: + music()
PartyKit > SpaceKit: + music()
PartyKit > PartyService: play it
::

- **New family**: write one class `DinoKit` and its parts. No old class is opened. 
- **New part**: add `music()` to the interface. Now **every** kit must be opened.

So use an abstract factory when the list of parts is stable and the families grow.

## Compared with factory method
::stack Which factory?
cols: | Factory method | Abstract factory
{eth} Makes | One thing | A family of things
{good} Form | One method in a parent class | A whole object with several methods
{tcp} You change it by | Writing a child class | Handing in another factory object
{warm} Typical | `createTicket()` | A theme, a platform, a database brand
::

They like each other: the methods of an abstract factory are often factory methods.

## Where you meet it
- **Looks of a program**: light and dark buttons, windows and menus that belong together.
- **Databases**: connection, command and transaction must be from the same brand. In Java, a `Connection` of a database makes matching statements.
- **Tests**: a "fake family" of clock, mail and payment, made by one test kit.

## When not to
If there is one family, you do not need it. If the parts do not have to match, a few simple factories are clearer. In an interview it is rarely needed: do not force it into a parking lot.

> tip: One sentence for the interview|"Factory method makes one product and a child class decides. Abstract factory makes a family of products that must match, and I hand in the factory as an object."

## The official words
| They say | It means |
| **Product family** | Things that belong together, such as all pirate parts |
| **Concrete factory** | The class that makes one family, such as `PirateKit` |
| **Variant** | One of the families: pirates or space |
| **Consistency** | The promise that parts of two families are never mixed |

!! An abstract factory makes a family of objects that belong together.
!! The choice of the family is made once, at the start. After that nothing can be mixed.
!! A new family is easy to add. A new part means opening every factory.

?? Which problem does the abstract factory solve?
Several objects must match, and the choice of the family should be made only once.
?? How many methods does the factory interface have?
One for each part of the family.
?? You add a new family "dinosaurs". Which old classes change?
None. You write a new kit class and its parts.
?? You add a new part "music". What happens?
The interface gets a new method, and every kit class must be opened.
?? What is the difference to a factory method?
Factory method makes one thing and a child class decides. Abstract factory is an object that makes a whole matching family.
