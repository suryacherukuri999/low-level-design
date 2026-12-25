title: O: open for new things, closed for changes
sum: How to add a new kind of thing without editing the code that already works, and when an if is fine.
words: ocp open closed principle extension modification if else switch interface polymorphism plug in plugin new class registry strategy solid o
code: bad good good good
---
The **open-closed principle** says: code should stay *open for extension and closed for modification*. In simple words: **you can add a new kind of thing by adding a new class, and you do not have to open the classes that already work.** The idea comes from Bertrand Meyer (1988). Today it is nearly always done with an interface.

> ex: The wall socket|You buy a new lamp. You plug it in. Nobody opens the wall, nobody changes the cables. The socket is closed for changes and open for every device that has the right plug.

## The problem: the growing if
A web shop calculates shipping. There are two carriers today.

```java
class ShippingCalculator {
    int cents(String carrier, int grams) {
        if (carrier.equals("post")) {
            return grams <= 1000 ? 350 : 650;
        } else if (carrier.equals("bike")) {
            return 500;
        }
        throw new IllegalArgumentException("unknown carrier " + carrier);
    }
}

System.out.println(new ShippingCalculator().cents("post", 1500));
System.out.println(new ShippingCalculator().cents("bike", 1500));
```
```python
class ShippingCalculator:
    def cents(self, carrier: str, grams: int) -> int:
        if carrier == "post":
            return 350 if grams <= 1000 else 650
        elif carrier == "bike":
            return 500
        raise ValueError(f"unknown carrier {carrier}")

print(ShippingCalculator().cents("post", 1500))
print(ShippingCalculator().cents("bike", 1500))
```
```text
650
500
```

It works. Then drones arrive, then a night courier, then a cold box for food. Every time somebody opens this method. And it is not the only one. The same `if` stands in four files, and each of them gets one more branch:

::flow One new carrier, four old files are opened
A new carrier:hl@1.5,0
price.java:x@0,1 | label.java:x@1,1 | day.java:x@2,1 | icon.java:x@3,1
A new carrier > price.java
A new carrier > label.java
A new carrier > day.java
A new carrier > icon.java
::

The danger is not the typing. The danger is that **working code** is edited: the price for the post can break while you add a drone. And if you forget one of the four places, you notice it when the first drone flies.

## The cure: a promise and one class for each kind
Ask: *what is different from carrier to carrier?* The price. *What stays the same?* That there is a price. So the promise is "you can ask me for my price".

::uml The new carrier plugs in like a lamp
Checkout@0,0 | + total(goods, grams, c)
interface Carrier@1.3,0 | + cents(grams): int | + label(): String
Post:dim@0.4,1 | Bike:dim@1.3,1 | Drone:new@2.2,1 | + cents(grams): int | + label(): String
Checkout ..> Carrier: asks
Post ..|> Carrier
Bike ..|> Carrier
+ Drone ..|> Carrier
::

```java
interface Carrier {
    int cents(int grams);
    String label();
}

class Post implements Carrier {
    @Override public int cents(int grams) { return grams <= 1000 ? 350 : 650; }
    @Override public String label() { return "Post"; }
}

class Bike implements Carrier {
    @Override public int cents(int grams) { return 500; }
    @Override public String label() { return "Bike"; }
}

class Checkout {
    String total(int goodsCents, int grams, Carrier carrier) {
        int all = goodsCents + carrier.cents(grams);
        return carrier.label() + ": " + all + " cents";
    }
}
```
```python
from abc import ABC, abstractmethod

class Carrier(ABC):
    @abstractmethod
    def cents(self, grams: int) -> int: ...

    @abstractmethod
    def label(self) -> str: ...

class Post(Carrier):
    def cents(self, grams: int) -> int:
        return 350 if grams <= 1000 else 650

    def label(self) -> str:
        return "Post"

class Bike(Carrier):
    def cents(self, grams: int) -> int:
        return 500

    def label(self) -> str:
        return "Bike"

class Checkout:
    def total(self, goods_cents: int, grams: int, carrier: Carrier) -> str:
        total = goods_cents + carrier.cents(grams)
        return f"{carrier.label()}: {total} cents"
```

Now the drone arrives. This is **all** you write, in a new file:

```java
class Drone implements Carrier {
    @Override public int cents(int grams) {
        if (grams > 2000) throw new IllegalArgumentException("too heavy for a drone");
        return 900;
    }
    @Override public String label() { return "Drone"; }
}
```
```python
class Drone(Carrier):
    def cents(self, grams: int) -> int:
        if grams > 2000:
            raise ValueError("too heavy for a drone")
        return 900

    def label(self) -> str:
        return "Drone"
```

```java
Checkout checkout = new Checkout();
System.out.println(checkout.total(2000, 1500, new Post()));
System.out.println(checkout.total(2000, 1500, new Bike()));
System.out.println(checkout.total(2000, 1500, new Drone()));
```
```python
checkout = Checkout()
print(checkout.total(2000, 1500, Post()))
print(checkout.total(2000, 1500, Bike()))
print(checkout.total(2000, 1500, Drone()))
```
```text
Post: 2650 cents
Bike: 2500 cents
Drone: 2900 cents
```

::useq The checkout does not know who answers
You:actor | checkout: Checkout | drone: Drone
0>1: total(2000, 1500, drone)
1>2: cents(1500)
2-->1: 900
1>2: label()
2-->1: "Drone"
1-->0: "Drone: 2900 cents"
::

## "But somewhere there must still be an if"
True. When the customer clicks "drone" on the web page, a piece of text must become an object. The trick is: **this choice lives in one place only**, usually in a small table or a [factory](factory-method.html).

::flow The choice happens once, at the door
Click "drone":c@0,1
Table of carriers:hl@1.3,1
Drone object:ok@2.6,1
price:s@3.9,0 | label:s@3.9,1 | day:s@3.9,2
Click "drone" > Table of carriers
Table of carriers > Drone object
Drone object > price
Drone object > label
Drone object > day
::

## Three ways to stay open
::stack Which tool fits?
cols: What differs | Tool | Example
{good} Behaviour | A new class behind an interface | Carriers, payments, game figures
{eth} One small formula | A function that is handed in | Sorting with your own rule
{warm} Only numbers | Data: a table or a file | Price for each city
::

If the three carriers only had different numbers, three classes would be too much. A table `{"post": 350, "bike": 500}` is also open: you add a line, no code changes.

## When an if is perfectly fine
Not every `if` breaks the rule. Two signs say "leave it":

- The cases **cannot grow**: a coin has two sides, a week has seven days.
- The `if` exists **once** and has two short branches.

Use the rule of three: the first case is written simply, for the second you smile, for the third you build the interface. Building sockets for lamps that nobody plans to buy is against [YAGNI](yagni.html).

::plot What happens when more and more carriers arrive
x: carriers added so far
y: old files you had to open
xt: 0=0, 2=2, 4=4, 6=6, 8=8
yt: 0=0, 8=8, 16=16, 24=24, 32=32
line the same if in 4 files [hot]: 0 0, 8 32
line one line in the table of carriers [good]: 0 0, 8 8
::

> tip: Say it in the interview|"New vehicle types will come, so the fee is behind an interface. If you ask me for electric cars now, I add one class and the parking lot stays closed." Then really show it: the next question is often exactly this.

## The official words
| They say | It means |
| **OCP (open-closed principle)** | New kinds come as new classes, old code stays as it is |
| **Extension point** | The place where new kinds plug in: the interface `Carrier` |
| **Registry** | The table from a word to an object, such as "drone" to `Drone` |
| **Polymorphism** | One call, `cents(...)`, and each carrier answers in its own way |
| **Strategy pattern** | The pattern for rules that can be exchanged |

!! Open for new classes, closed for edits in code that already works.
!! I look for what differs, put it behind an interface, and keep the choice in one place.
!! An if with two fixed cases is fine. I open the design when a third kind arrives.

?? What does "closed for modification" protect you from?
From breaking code that already works and is tested while you add something new.
?? Which question helps you to find the interface?
"What is different from kind to kind, and what stays the same?"
?? There is still one place that turns the text "drone" into an object. Is that against the rule?
No. One place is fine. The problem is the same if-chain in many places.
?? The carriers differ only by a fixed price. Is a class for each a good idea?
No, a table with prices is enough. A new line in the table is also an extension.
?? When is a normal if better than an interface?
When there are few cases that cannot grow and the decision is needed only once.
