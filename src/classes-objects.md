title: Classes and objects
sum: What a class is, what an object is, how an object is born, and why two variables can mean the same object.
words: class object instance constructor field attribute method state behaviour identity reference pointer static heap stack garbage collector new self this null
code: card card card count
---
A **class** is a plan. An **object** is one real thing made from this plan. Everything else in low-level design is built from these two words, so we take our time here.

> ex: Bus cards|A bus company prints one plan for its cards: every card has a number and some money on it. From this one plan it makes 50,000 cards. Yours has 12 euros on it, mine has none. Same plan, different cards.

## The problem: things that belong together lie apart
Suppose you store the cards without classes. You use three lists: one for the numbers, one for the owners, one for the money. Place 2 in each list belongs to the same card.

::cells Three lists, held together only by the position
row Place: 0, 1, 2, 3
row Number: A-17, B-42, C-08, D-55
row Owner: Anna, Ben, Dev:hot, :gap
row Cents: 760, 0, 1200, 300
note: Cara gave the card back, but was deleted from one list only. Now Dev has Cara's money, and card D-55 has no owner
::

Nothing in the program says that these three lists belong together. One forgotten line, and every card behind this place is wrong. And the rule "you cannot ride without money" must be repeated wherever somebody touches the list of cents.

## The class: data and actions in one place
A class puts together what belongs together:

- **Fields** (also called attributes): what every object knows. All field values together are the **state** of the object.
- **Methods**: what every object can do. They are its **behaviour**.
- **Constructor**: the code that runs once when an object is made.

::uml The plan of a bus card
class BusCard:hl@0,0 | - number: String | - cents: int | + BusCard(number) | + topUp(amount) | + ride(price): boolean | + cents(): int
note N1@1,0 | Fields in the middle part. | Methods below, the constructor first. | Minus = private, plus = public.
N1 .. BusCard
::

```java
class BusCard {
    private final String number;
    private int cents = 0;

    BusCard(String number) {
        if (number.isBlank()) throw new IllegalArgumentException("a card needs a number");
        this.number = number;
    }

    void topUp(int amount) {
        if (amount <= 0) throw new IllegalArgumentException("top up more than 0");
        cents += amount;
    }

    boolean ride(int price) {
        if (cents < price) return false;
        cents -= price;
        return true;
    }

    int cents() { return cents; }
    String number() { return number; }
}
```
```python
class BusCard:
    def __init__(self, number: str) -> None:
        if not number.strip():
            raise ValueError("a card needs a number")
        self._number = number
        self._cents = 0

    def top_up(self, amount: int) -> None:
        if amount <= 0:
            raise ValueError("top up more than 0")
        self._cents += amount

    def ride(self, price: int) -> bool:
        if self._cents < price:
            return False
        self._cents -= price
        return True

    def cents(self) -> int:
        return self._cents

    def number(self) -> str:
        return self._number
```

Now the rule about the money lives in **one** place, inside `ride`. Nobody can forget it.

::activity What happens inside ride(price)
s:start@0,0
Enough money?:d@1,0
Take the price off@2,0 | Answer "yes":ok@3,0
Answer "no":hl@1,1
s > Enough money?
Enough money? > Take the price off: yes
Enough money? > Answer "no": no
Take the price off > Answer "yes"
::

## The object: one real card
```java
BusCard anna = new BusCard("A-17");
BusCard ben = new BusCard("B-42");
anna.topUp(1000);

System.out.println(anna.ride(240) ? "Anna rides" : "Anna walks");
System.out.println(ben.ride(240) ? "Ben rides" : "Ben walks");
System.out.println(anna.cents() + " and " + ben.cents());
```
```python
anna = BusCard("A-17")
ben = BusCard("B-42")
anna.top_up(1000)

print("Anna rides" if anna.ride(240) else "Anna walks")
print("Ben rides" if ben.ride(240) else "Ben walks")
print(f"{anna.cents()} and {ben.cents()}")
```
```text
Anna rides
Ben walks
760 and 0
```

Both cards know the same methods. But each one has its **own** values. When Anna pays, Ben's card does not change.

::uml One class, two objects with their own values
BusCard:hl@0.5,0 | - number: String | - cents: int | + topUp(amount) | + ride(price): boolean
object anna: BusCard@0,1 | number = "A-17" | cents = 760
object ben: BusCard@1,1 | number = "B-42" | cents = 0
anna: BusCard ..> BusCard: made from
ben: BusCard ..> BusCard: made from
::

## How an object is born
::steps What happens in the line: new BusCard("A-17")
Find room | The computer reserves a piece of memory for one card | memory
Run the constructor | Is the number empty? If yes, stop with an error. No card exists then | check
Fill the fields | number = "A-17", cents = 0 | state
Give back the address | The variable `anna` now knows where the card lies | reference
::

The constructor is a guard at the door: **an object is either complete and right, or it does not exist.** So no other method has to ask "do I have a number?".

## Two variables, one object
A variable does not contain the card. It contains the *place* where the card lies. This is called a **reference**. Think of a sheet of paper with an address: you can copy the address many times, but there is still only one house.

```java
BusCard shared = anna;                  // copies the address, not the card
shared.ride(240);
System.out.println("Anna has " + anna.cents());

BusCard twin = new BusCard("A-17");     // a second, new card
System.out.println(shared == anna ? "same card" : "two cards");
System.out.println(twin == anna ? "same card" : "two cards");
```
```python
shared = anna                           # copies the address, not the card
shared.ride(240)
print(f"Anna has {anna.cents()}")

twin = BusCard("A-17")                  # a second, new card
print("same card" if shared is anna else "two cards")
print("same card" if twin is anna else "two cards")
```
```text
Anna has 520
same card
two cards
```

::flow Three variables, two cards
anna:t@0,0 | shared:t@0,1 | twin:t@0,2
Card A-17^520 cents:hl@1,0.5 | Card A-17^0 cents:s@1,2
anna > Card A-17^520 cents
shared > Card A-17^520 cents
twin > Card A-17^0 cents
::

The same happens when you give an object to a method: the method gets the address. If it changes the card, you see the change too.

> warn: Same data is not the same object|`twin` has the same number as Anna's card, but it is another object. If two objects with the same values should count as *equal*, you must say so in the class. That is the topic of [Equal or the same](equality.html).

A variable can also point to nothing: `null` in Java, `None` in Python. Calling a method on nothing stops the program with an error (`NullPointerException`, `AttributeError`).

## Where objects live, and how they end
::lanes The life of one card
x: made, used, forgotten, removed
lane Variable :: 0-2 anna knows the address:ok; 2-3 nobody knows it:dim
lane Object :: 0-2 card A-17 in memory:cool; 2-3 waits:warm
mark 2: last variable is gone
::

Objects live in a big area of memory called the **heap**. The variables of a running method live in a smaller area, the **stack**. As long as somebody knows the address, the object stays. When nobody knows it any more, the **garbage collector**, a cleaning helper inside Java and Python, frees the memory. You do not have to do it yourself.

## Things that belong to the plan, not to one object
How many cards were made in total? No single card knows that. Such a value belongs to the class itself. Java calls it `static`; in Python it is written directly in the class. In diagrams it is underlined.

::uml The counter exists once, not once per card
CountedCard:hl@0.5,0 | - made: int $ | - id: int | + made(): int $ | + id(): int
object first: CountedCard@0,1 | id = 1
object second: CountedCard@1,1 | id = 2
first: CountedCard ..> CountedCard
second: CountedCard ..> CountedCard
::

```java
class CountedCard {
    private static int made = 0;
    private final int id;

    CountedCard() {
        made++;
        id = made;
    }

    static int made() { return made; }
    int id() { return id; }
}
```
```python
class CountedCard:
    _made = 0

    def __init__(self) -> None:
        CountedCard._made += 1
        self._id = CountedCard._made

    @classmethod
    def made(cls) -> int:
        return cls._made

    def id(self) -> int:
        return self._id
```

Use it rarely. A shared value is hard to test, and two threads can disturb each other there.

## Class, field or method?
In an interview you read a text and must decide what becomes what. A first, simple rule:

::stack From words to code
cols: In the text | Usually becomes | Example
{tcp} A noun with its own data and rules | A class | card, driver, trip
{good} A noun that only describes another one | A field | number, amount, colour
{eth} A verb | A method | ride, top up, block
{hot} "How many cards in total" | A field of the owner of the list | the bus company
::

> tip: One class, one idea|If you cannot say in one short sentence what a class is for, it is probably two classes. More about this in [One job per class](srp.html).

## The official words
| They say | It means |
| **Instance** | Another word for an object |
| **To instantiate** | To make an object from a class with `new` |
| **Instance variable, class variable** | A value of one object, or one value for the whole class |
| **Pass by value** | The method gets a copy of the address, not a copy of the card |
| **Memory leak** | Nobody needs the object any more, but some variable still knows it |

!! A class is the plan, an object is one thing made from it, with its own state and its own identity.
!! I check everything in the constructor, so an object is either valid or it does not exist.
!! Assigning an object copies the reference, not the object. Both variables then see the same changes.

?? What is the difference between state and behaviour?
State is what an object knows at the moment: the values of its fields. Behaviour is what it can do: its methods.
?? Why is one class better than three lists with the same positions?
The data that belongs together stays together, and its rules stand in one place. Nothing can slip to a wrong position.
?? What does the line `BusCard shared = anna;` do?
It copies the reference. There is still one card, and both names mean this card.
?? What is the constructor good for?
It fills the fields and checks them. A wrong object is refused before anybody can use it.
?? When do you use a static field?
When a value belongs to the class as a whole and not to one object, like a counter. Use it rarely.
