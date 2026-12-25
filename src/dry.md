title: DRY: say every fact once
sum: Don't Repeat Yourself: why one rule in three places goes wrong, how to bring it home, and when two equal pieces of code should stay apart.
words: dry don't repeat yourself duplication copy paste single source of truth rule of three wet write everything twice knowledge wrong abstraction constant
code: bad good twins stored
---
**DRY** means *Don't Repeat Yourself*. Every fact and every rule of your program should live in **one** place. If it changes, you change one line, and the whole program knows it. The rule comes from the book *The Pragmatic Programmer* (1999) by Andy Hunt and Dave Thomas.

> ex: The phone number|You move and get a new phone number. If it stands only in your profile, you change it once. If you wrote it on 40 paper cards for your friends, some of them will call the wrong number for years.

## The problem: one rule, three copies
An online shop has a rule: "From 40 euros the delivery is free, below that it costs 4.90." The rule is needed on the cart page, in the checkout and in the confirmation email. Three people wrote it three times.

```java
class CartPage {
    String hint(int cents) { return cents >= 4000 ? "free delivery" : "delivery 4.90"; }
}
class Checkout {
    int total(int cents) { return cents >= 4000 ? cents : cents + 490; }
}
class Mail {
    String line(int cents) { return cents > 4000 ? "Delivery: free" : "Delivery: 4.90"; }
}

System.out.println(new CartPage().hint(4000));
System.out.println(new Checkout().total(4000));
System.out.println(new Mail().line(4000));
```
```python
class CartPage:
    def hint(self, cents: int) -> str:
        return "free delivery" if cents >= 4000 else "delivery 4.90"

class Checkout:
    def total(self, cents: int) -> int:
        return cents if cents >= 4000 else cents + 490

class Mail:
    def line(self, cents: int) -> str:
        return "Delivery: free" if cents > 4000 else "Delivery: 4.90"

print(CartPage().hint(4000))
print(Checkout().total(4000))
print(Mail().line(4000))
```
```text
free delivery
4000
Delivery: 4.90
```

Look closely: somebody wrote `>` instead of `>=` in the mail. For exactly 40 euros the shop says "free" twice and "4.90" once. And next month the limit goes up to 50 euros. Will the person who changes it find all three places?

::flow One rule, three copies. The change reaches two of them
Rule changes^40 → 50 euros:hl@0,1
Cart page^50:ok@1,0 | Checkout^50:ok@1,1 | Mail^still 40:bad@1,2
Customer calls^the hotline:bad@2,2
Rule changes^40 → 50 euros > Cart page^50
Rule changes^40 → 50 euros > Checkout^50
Rule changes^40 → 50 euros ~> Mail^still 40: forgotten
Mail^still 40 => Customer calls^the hotline
::

## The cure: give the rule a home
```java
class Delivery {
    private static final int FREE_FROM = 4000;
    private static final int FEE = 490;

    static int fee(int cents) { return cents >= FREE_FROM ? 0 : FEE; }
    static String text(int cents) { return fee(cents) == 0 ? "free" : "4.90"; }
}

int basket = 4000;
System.out.println("Cart: delivery " + Delivery.text(basket));
System.out.println("Checkout: " + (basket + Delivery.fee(basket)));
System.out.println("Mail: delivery " + Delivery.text(basket));
```
```python
class Delivery:
    _FREE_FROM = 4000
    _FEE = 490

    @classmethod
    def fee(cls, cents: int) -> int:
        return 0 if cents >= cls._FREE_FROM else cls._FEE

    @classmethod
    def text(cls, cents: int) -> str:
        return "free" if cls.fee(cents) == 0 else "4.90"

basket = 4000
print(f"Cart: delivery {Delivery.text(basket)}")
print(f"Checkout: {basket + Delivery.fee(basket)}")
print(f"Mail: delivery {Delivery.text(basket)}")
```
```text
Cart: delivery free
Checkout: 4000
Mail: delivery free
```

::uml Three users, one home for the rule
CartPage@0,0 | Checkout@1,0 | Mail@2,0
Delivery:hl@1,1 | - FREE_FROM: int $ | - FEE: int $ | + fee(cents): int $ | + text(cents): String $
CartPage ..> Delivery
Checkout ..> Delivery
Mail ..> Delivery
::

Programmers call such a home the **single source of truth**: whoever wants to know the rule asks there.

::stack Which home fits?
cols: What is repeated | Give it this home
{good} A number or a text | A constant with a name: `FREE_FROM`
{good} A calculation or a check | A method, in the class that owns the data
{tcp} The same steps with one difference | A [Template method](template-method.html) or a small [Strategy](strategy.html)
{tcp} A list of cases | An [enum](enums.html) with data, or a table
{eth} Settings per country or customer | One settings file or one database table
::

## It is about knowledge, not about equal letters
Now the part that many people get wrong. Two pieces of code can look the same and still say **different things**.

```java
class Shop {
    static final int MAX = 30;                 // "30 is 30, so one constant is enough"
    static boolean parcelOk(int kilos) { return kilos <= MAX; }
    static boolean cartOk(int items) { return items <= MAX; }
}

System.out.println(Shop.parcelOk(28) + " " + Shop.cartOk(28));
```
```python
class Shop:
    MAX = 30                                   # "30 is 30, so one constant is enough"

    @staticmethod
    def parcel_ok(kilos: int) -> bool:
        return kilos <= Shop.MAX

    @staticmethod
    def cart_ok(items: int) -> bool:
        return items <= Shop.MAX

print(str(Shop.parcel_ok(28)).lower(), str(Shop.cart_ok(28)).lower())
```
```text
true true
```

30 kilos is a rule of the delivery company. 30 items is a wish of the web designer. They are equal **by accident**. When the delivery company goes down to 25 kilos, somebody changes `MAX`, and suddenly nobody can buy more than 25 things.

::flow Two facts that only look the same
Delivery company:x@0,0 | Web designer:c@0,1
MAX = 30:hl@1,0.5
Parcel in kilos:ok@2,0 | Cart in items:bad@2,1
Delivery company => MAX = 30: now 25!
Web designer > MAX = 30: 30, please
MAX = 30 > Parcel in kilos
MAX = 30 => Cart in items: also 25, by mistake
::

> tip: The test question|"If one of them changes, must the other one **always** change too?" If yes, it is one fact: bring it together. If no, leave them apart, even if the letters are the same today.

::activity Should I join the two pieces?
s:start@0,0
Do both say the same fact?:d@1,0 | Leave them apart:ok@2,0
Is it the third time you see it?:d@1,1 | Wait. Two may be chance:hl@2,1
Give the fact one home:ok@1,2
s > Do both say the same fact?
Do both say the same fact? > Leave them apart: no
Do both say the same fact? > Is it the third time you see it?: yes
Is it the third time you see it? > Wait. Two may be chance: no, and it is small
Is it the third time you see it? > Give the fact one home: yes, or it is a business rule
::

::stack Practise: one fact or chance?
cols: You see twice | One fact? | So
{good} "Guests under 12 pay half" at the desk and on the web page | Yes | One home
{good} The path `/photos/2026` in the upload and in the download | Yes | One home
{hot} 24 hours in a day and 24 places in a course | No, chance | Two names
{hot} `name must not be empty` for a guest and for a room | Mostly chance. Rooms may get numbers later | Leave it twice
::

This "wait until the third time" is known as the **rule of three**. A wrong joint method is worse than two copies: it gets one switch after the other (`if (isMail) ... else ...`) until nobody understands it.

## Facts can also be repeated in data
An order has three lines and a field `sum`. The sum is already known from the lines. Now the same fact is stored twice, and one day they disagree.

::tables The sum is stored although the lines already say it
[lines] order, item, cents
7, book, 1200
7, pen, 300
op a pen is added, the sum is not
[orders] id, sum
7, 1200 !hot
::

```java
import java.util.*;

record Line(String item, int cents) {}

class Order {
    private final List<Line> lines = new ArrayList<>();
    void add(Line line) { lines.add(line); }
    int sum() { return lines.stream().mapToInt(Line::cents).sum(); }   // asked, not stored
}

Order order = new Order();
order.add(new Line("book", 1200));
order.add(new Line("pen", 300));
System.out.println(order.sum());
```
```python
from dataclasses import dataclass

@dataclass(frozen=True)
class Line:
    item: str
    cents: int

class Order:
    def __init__(self) -> None:
        self._lines: list[Line] = []

    def add(self, line: Line) -> None:
        self._lines.append(line)

    def sum(self) -> int:
        return sum(l.cents for l in self._lines)        # asked, not stored

order = Order()
order.add(Line("book", 1200))
order.add(Line("pen", 300))
print(order.sum())
```
```text
1500
```

Calculate it when you need it. Store it only if the calculation is really too slow, and then change both in the same method.

## In an interview
You will not have time to clean everything. Watch for one thing: **the same check in two methods**, for example "is the place free?" in `park()` and in `reserve()`. Pull it out into one small private method and say why.

## The official words
| They say | It means |
| **Duplication** | The same fact in more than one place |
| **WET (write everything twice)** | The joke name for the opposite of DRY |
| **Premature abstraction** | A shared method made too early, for things that only look alike |
| **Magic number** | A bare number that nobody explains, such as 4000 |
| **Refactoring** | Making the code better inside, while it still does the same |
| **Derived value** | Something you can calculate from other data, such as the sum |

!! DRY is about facts, not about letters: every rule has one home, and everybody asks there.
!! Before I join two equal pieces I ask: must they always change together? If not, I leave them apart.
!! I do not store what I can calculate, because stored copies start to disagree.

?? What does DRY mean?
Don't Repeat Yourself: each piece of knowledge, for example a rule or a limit, lives in exactly one place.
?? What is the danger of a copied rule?
When it changes, one copy is forgotten. Then the program gives two different answers to the same question.
?? Two constants both have the value 30. Should you join them?
Only if they are the same fact. If they are equal by chance, keep two constants with two names.
?? What is the rule of three?
Wait until the same thing appears for the third time before you build a shared method. Two may be chance.
?? Why is a stored sum next to its lines a risk?
It repeats a fact. If the lines change and the sum does not, nobody knows which one is right.
