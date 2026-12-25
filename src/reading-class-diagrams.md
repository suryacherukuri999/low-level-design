title: How to read a UML class diagram
sum: Boxes, signs, lines and small numbers. After this page you can read every class diagram on this site out loud.
words: uml class diagram how to read symbols plus minus hash arrow triangle diamond multiplicity 1..* private public protected notation cheat sheet beginner
---
A class diagram is a drawing of the building blocks of a program. Its signs belong to **UML** (Unified Modeling Language), an agreed way to draw programs. There are only four things to learn: the **box**, the **sign** in front of a line, the **lines** between boxes, and the **small numbers** at the ends.

> ex: A map of the underground|You do not need to know a city to read its underground map. You need to know that a dot is a station and a line is a train. A class diagram is such a map, and this page is its legend.

## 1. The box
One box is one class. It has up to three parts, from top to bottom: the name, what it knows, what it can do.

::uml One class: a pizza
Pizza:hl@0,0 | - name: String | - price: int | - ready: boolean | + bake() | + priceWith(tip: int): int
note N1@1,0 | Top: the name. Middle: what a pizza knows (its fields). Bottom: what it can do (its methods).
N1 .. Pizza
::

Read a line like this: *name, colon, type*. For a method: *name, in brackets what goes in, colon, what comes out*.

::note Read the lines of the box out loud
- price: int || It knows a price. The price is a whole number.
+ bake() || You can tell it to bake. Nothing goes in, nothing comes out.
+ priceWith(tip: int): int || Give it a tip (a number), and you get a number back.
::

The drawing does not say how `bake` works inside. It shows what is there, not how it is done.

## 2. The sign in front
The sign tells you who may use this line.

::stack Four signs. The first two are nearly always enough
cols: Sign | Name | Who may use it
{good} **+** | public | Everybody
{hot} **-** | private | Only the class itself
{warm} **#** | protected | The class and its children
{plain} **~** | package | Classes in the same folder (Java)
::

Normally fields have a minus and the important methods have a plus. That means: *the data belongs to me, but you can ask me to do something.* The lesson on [encapsulation](encapsulation.html) explains why.

## 3. Special boxes
A small word above the name, in these signs « », says that the box is not a normal class.

::uml Four boxes that are not normal classes
interface Payable@0,0 | + pay(amount: int)
abstract Dish@1,0 | - price: int | + cook() *
enum Size@2,0 | SMALL | MEDIUM | LARGE
object p1: Pizza@3,0 | name = "Funghi" | price = 9
::

- **«interface»**: a promise without any code. "Whoever signs this can pay." See [interfaces](interfaces.html).
- **«abstract»**: a half-finished class. Others complete it. Names in *slanted* letters are the unfinished parts.
- **«enum»**: a short fixed list. A size is one of these three, and nothing else.
- **An underlined name** is not a class but one real **object**: this one pizza, with real values.

## 4. The lines
Six lines, and each one has a meaning. Look at the **end** of the line first.

::uml Two lines that say: is a kind of
Dish@0,0 | Soup@0,1 | interface Payable@1,0 | Order@1,1
Soup --|> Dish: extends
Order ..|> Payable: implements
::

A hollow triangle means **"is a kind of"**. The triangle always points to the more general thing. A full line: a class extends a class. A dashed line: a class keeps the promise of an interface.

::uml Four lines that say: has something to do with
Waiter@0,0 | Table@0,1 | Team@1,0 | Cook@1,1 | Menu@2,0 | Page@2,1 | Chef@3,0 | Oven@3,1
Waiter --> Table: knows
Team o-- Cook: has
Menu *-- Page: owns
Chef ..> Oven: uses
::

::stack Read each one as a sentence
cols: Line | Say | Example
{plain} Full line, open arrow | A **knows** B for a longer time | The waiter remembers the table
{warm} Hollow diamond | A **has** B, but B can live alone | The team breaks up, the cook stays
{hot} Filled diamond | A **owns** B, they live and die together | Throw away the menu, and its pages are gone
{plain} Dashed line, open arrow | A **uses** B only for a moment | The chef opens the oven, then forgets it
::

The diamond always sits at the **whole**, not at the part. All six lines have their own lessons, from [association](association.html) to [realization](realization.html).

## 5. The small numbers
Numbers at the ends say how many objects stand on that side.

::uml One table has many orders. Each order belongs to exactly one table
Table@0,0 | Order@1,0 | Line@2,0
Table 1 --> 0..* Order: has
Order 1 *-- 1..* Line: contains
::

::note How many?
1 || exactly one
0..1 || none or one
* || any number, also none. The same as 0..*
1..* || at least one
2..4 || two, three or four
::

To read it, start at one box and take the number at the **other** end: "One table has *any number of* orders. One order belongs to *one* table."

## Now read a whole one
::uml A small restaurant
Restaurant:hl@1,0 | - tables: List<Table> | + findTable(people): Table
Table@1,1 | - seats: int | + isFree(): boolean
Order@2,1 | - open: boolean | + add(dish) | + total(): int
abstract Dish@2,2 | - price: int
Soup@1.5,3 | Pizza@2.5,3
interface Printer@2,0 | + print(text)
Restaurant 1 *-- 1..* Table
Restaurant --> Printer
Table 1 --> 0..1 Order: current
Order o-- 1..* Dish
Soup --|> Dish
Pizza --|> Dish
::

Read it aloud, box by box:

1. A restaurant **owns** at least one table and can find a table for a number of people.
2. It **knows** a printer. Which printer? Any one that keeps the promise `print`.
3. A table has at most one current order.
4. An order **has** one or more dishes and can add up the total.
5. Soup and pizza are both **kinds of** dish.

That took half a minute, and you know the whole program without a line of code.

> warn: Three mistakes that everybody makes at first|1. The triangle points to the parent, not to the child. 2. The diamond sits at the whole, not at the part. 3. The number belongs to the box next to it, not to the box where you started.

::stack The whole legend, to repeat before an interview
cols: You see | You say
{plain} + and - | public and private
{plain} «interface» | a promise, no code inside
{good} A hollow triangle | "is a kind of", it points to the general thing
{plain} An open arrow | "knows"
{warm} A hollow diamond | "has", the part can live alone
{hot} A filled diamond | "owns", the part dies with the whole
{plain} Any dashed line | weaker: a promise, or only for a moment
::

## The official words
| They say | It means |
| **Multiplicity** | The small numbers at the ends of a line |
| **Visibility, access modifier** | Who may use it: the sign in front of a line |
| **Attribute, operation** | UML's names for a field and a method |
| **Generalization** | The line "is a kind of", in code: inheritance |
| **Stereotype** | The small word in « » above a name |
| **Navigability** | The open arrow: it shows who knows whom |

!! This box is the class, the minus lines are its private data, and the plus lines are what others may ask it to do.
!! The hollow triangle points to the general type. The diamond sits at the whole.
!! I read a line as a sentence: one order contains one or more lines, and the lines cannot live without the order.

?? What are the three parts of a class box?
The name on top, the fields in the middle, the methods at the bottom.
?? What does a minus in front of a field mean?
It is private: only the class itself may touch it.
?? A dashed line with a hollow triangle goes from Order to Payable. Read it.
Order implements the interface Payable: it keeps this promise.
?? What is the difference between the hollow and the filled diamond?
Hollow: the part can live alone. Filled: the part belongs to the whole and disappears with it.
?? "Table 1 --> 0..* Order". How many orders can one table have?
Any number, also none. Take the number at the other end, next to Order.
