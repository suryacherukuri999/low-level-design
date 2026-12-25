title: Null object: somebody who does nothing
sum: Instead of asking "is there one?" fifty times, use an object that politely does nothing.
words: null object pattern NullPointerException None null check optional default do nothing guest neutral
code: bad good good trap
---
`null` in Java and `None` in Python mean "there is nothing". Whoever calls a method on it gets an error. So the code fills up with questions: is it there? The **null object** pattern answers them once: it uses a real object that **does nothing**.

> ex: The empty chair|A club has a rule: after each game, the captain and the helper of the captain sign the sheet. Some teams have no helper. The referee could ask each time: "Do you have one?" Simpler: those teams write the name "nobody" in the list. "Nobody" signs with a line. The rule stays the same for all teams.

## The problem: the same question everywhere
In a shop some guests have a loyalty card, others do not.

```java
class Card {
    private int points = 0;
    int discount(int cents) { return cents / 10; }
    void add(int newPoints) { points += newPoints; }
    String greeting() { return "You have " + points + " points"; }
}

class Checkout {
    static void pay(Card card, int cents) {
        int price = cents;
        if (card != null) price -= card.discount(cents);
        System.out.println("pay " + price);
        if (card != null) card.add(price / 100);
        if (card != null) System.out.println(card.greeting()); // forget one: crash
    }
}

Checkout.pay(new Card(), 2000);
Checkout.pay(null, 2000);
```
```python
class Card:
    def __init__(self) -> None:
        self._points = 0
    def discount(self, cents: int) -> int:
        return cents // 10
    def add(self, new_points: int) -> None:
        self._points += new_points
    def greeting(self) -> str:
        return f"You have {self._points} points"

def pay(card: Card | None, cents: int) -> None:
    price = cents
    if card is not None:
        price -= card.discount(cents)
    print(f"pay {price}")
    if card is not None:
        card.add(price // 100)
    if card is not None:
        print(card.greeting())  # forget one: crash

pay(Card(), 2000)
pay(None, 2000)
```
```text
pay 1800
You have 18 points
pay 2000
```

Three questions in one small method. In a real shop there are fifty, in many classes. Forget **one**, and the program stops with a `NullPointerException`.

::cells Every place must remember to ask
row pay(): ask:ok, ask:ok, ask:ok
row print receipt: ask:ok, ask:ok
row send mail: ask:ok, forgotten:hot
row refund: ask:ok
::

## The pattern
Make an interface. The guest without a card gets the class `NoCard`. Its methods give the neutral answer: no discount, no points, no greeting.

::uml Both are cards, one of them does nothing
Checkout:hl@0,0 | + pay(card, cents)
interface Card@1.6,0 | + discount(cents): int | + add(points) | + greeting(): String
PlusCard@1,1 | - points: int
NoCard:new@2.2,1 | + discount(): 0 | + add(): nothing | + greeting(): ""
Checkout ..> Card: uses
PlusCard ..|> Card
NoCard ..|> Card
::

```java
interface Card {
    int discount(int cents);
    void add(int points);
    String greeting();

    Card NONE = new NoCard();                             // one for everybody
}

class PlusCard implements Card {
    private int points = 0;
    @Override public int discount(int cents) { return cents / 10; }
    @Override public void add(int newPoints) { points += newPoints; }
    @Override public String greeting() { return "You have " + points + " points"; }
}

class NoCard implements Card {
    @Override public int discount(int cents) { return 0; }
    @Override public void add(int points) { }             // nothing, on purpose
    @Override public String greeting() { return "Ask us about our card"; }
}
```
```python
from abc import ABC, abstractmethod
from typing import Final

class Card(ABC):
    @abstractmethod
    def discount(self, cents: int) -> int: ...
    @abstractmethod
    def add(self, points: int) -> None: ...
    @abstractmethod
    def greeting(self) -> str: ...

class PlusCard(Card):
    def __init__(self) -> None:
        self._points = 0
    def discount(self, cents: int) -> int:
        return cents // 10
    def add(self, points: int) -> None:
        self._points += points
    def greeting(self) -> str:
        return f"You have {self._points} points"

class NoCard(Card):
    def discount(self, cents: int) -> int:
        return 0
    def add(self, points: int) -> None:
        pass  # nothing, on purpose
    def greeting(self) -> str:
        return "Ask us about our card"

NO_CARD: Final[Card] = NoCard()  # one for everybody
```

Now the checkout has no questions left. It reads like the rule of the shop:

```java
class Checkout {
    static void pay(Card card, int cents) {
        int price = cents - card.discount(cents);
        System.out.println("pay " + price);
        card.add(price / 100);
        System.out.println(card.greeting());
    }
}

Checkout.pay(new PlusCard(), 2000);
Checkout.pay(Card.NONE, 2000);
```
```python
def pay(card: Card, cents: int) -> None:
    price = cents - card.discount(cents)
    print(f"pay {price}")
    card.add(price // 100)
    print(card.greeting())

pay(PlusCard(), 2000)
pay(NO_CARD, 2000)
```
```text
pay 1800
You have 18 points
pay 2000
Ask us about our card
```

Did you notice? The wish "say something friendly to guests without a card" cost **one line** in `NoCard`. Before, it would have been an `else` in many places.

::useq The checkout cannot see a difference
c: Checkout | n: NoCard
0>1: discount(2000)
1-->0: 0
0>1: add(20)
1-->0: (nothing happens)
0>1: greeting()
1-->0: "Ask us about our card"
::

A null object has no state, so one single object is enough for the whole program. That is why it is a constant (`Card.NONE`).

## Where the question is asked now
Somewhere the program must still find out whether there is a card. But only **once**, at the edge, where the data comes in.

::flow One question at the entrance, none inside
Scanner:c@0,0 | card found?:p@1.3,0 | PlusCard:ok@2.6,0 | NoCard:ok@2.6,1
Checkout, receipt, mail, refund:s@3.9,0
Scanner > card found?
card found? > PlusCard: yes
card found? > NoCard: no
PlusCard > Checkout, receipt, mail, refund
NoCard > Checkout, receipt, mail, refund
::

::bars Places in the shop that ask "is there a card?"
before | 8 | 8 | hot
with the null object | 1 | 1 | good
::

## When it is dangerous
Sometimes "nothing" is an **error**. If a parcel has no address, a `NoAddress` object that does nothing is a disaster: the parcel disappears and nobody hears about it.

```java
interface Address { boolean deliver(String parcel); }
class NoAddress implements Address {
    public boolean deliver(String parcel) { return true; }           // a lie!
}
System.out.println("delivered: " + new NoAddress().deliver("birthday present"));
```
```python
class NoAddress:
    def deliver(self, parcel: str) -> bool:
        return True  # a lie!

print(f"delivered: {str(NoAddress().deliver('birthday present')).lower()}")
```
```text
delivered: true
```

::flow The null object swallows the mistake
Parcel:c@0,0 | NoAddress:hl@1.4,0 | "delivered":bad@3,0
Parcel#2:c@0,1 | address missing?:p@1.4,1 | Exception:ok@3,1
Parcel > NoAddress
NoAddress => "delivered": nobody notices
Parcel#2 > address missing?
address missing? +> Exception: somebody repairs it
::

::stack What to use for "there is nothing"
cols: situation | use | example
{good} Nothing is normal, and "do nothing" is the right answer | null object | no loyalty card, no logging, no sound
{tcp} Nothing is normal, but the caller must decide | `Optional` in Java, "or `None`" in Python | search by name: found or not
{hot} Nothing is a mistake | an exception, at once | order without a customer
::

You know ready null objects already: an empty list instead of `null` (a loop over it simply does nothing), `Optional.empty()`, or the `NullHandler` in Python's logging.

> tip: In an interview|Return an **empty list**, never `null`, when nothing was found. That is the smallest null object, and interviewers notice it.

## The official words
| They say | It means |
| **No-op (no operation)** | A method that does nothing, on purpose |
| **Default behaviour** | What happens when nobody says anything else |
| **Stateless** | Without data of its own, so one object can serve everybody |
| **Special case** | The wider idea: one class for one unusual case, such as an unknown guest |

!! A null object is a real object that does nothing, in place of null.
!! The question "is there one?" is asked once, at the entrance.
!! Only use it when doing nothing is right. If something is missing by mistake, throw an exception.

?? What does a null object do when you call its methods?
Nothing, or it gives a neutral answer such as 0 or an empty text.
?? What is the advantage over a null check?
The check is in one place only, and nobody can forget it. All other code treats both cases the same.
?? Why is one single null object enough for the program?
It has no state, so everybody can share it.
?? When must you not use a null object?
When the missing thing is an error. The null object would hide it.
?? What should a method return when it finds no results?
An empty list, not null.
