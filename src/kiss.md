title: KISS: keep it simple
sum: Why the simplest design that does the job is the best one, how to spot too much cleverness, and how to stay simple in an interview.
words: kiss keep it simple stupid over-engineering complexity simple design readable clever code premature abstraction too many classes patterns everywhere
code: big small clever plain
---
**KISS** means *Keep It Simple, Stupid*. The phrase comes from aircraft engineers around 1960: a mechanic must be able to repair the plane with simple tools. For programs it means: take the simplest design that really does the job. Every class, every interface and every trick must earn its place.

> ex: The door with a manual|A normal door has a handle. Everybody understands it. Now imagine a door with a touch screen, a menu and three languages. It also opens. But guests stand in front of it, and when it breaks, you need a specialist.

## The problem: four classes for one multiplication
A restaurant app calculates the tip. Somebody has just read a book about design patterns.

```java
import java.util.function.Supplier;

interface TipStrategy { int apply(int cents); }

class PercentTipStrategy implements TipStrategy {
    private final int percent;
    PercentTipStrategy(int percent) { this.percent = percent; }
    @Override public int apply(int cents) { return cents * percent / 100; }
}

class TipStrategyFactory {
    static Supplier<TipStrategy> supplierFor(int percent) {
        return () -> new PercentTipStrategy(percent);
    }
}

class TipContext {
    private final TipStrategy strategy;
    TipContext(TipStrategy strategy) { this.strategy = strategy; }
    int execute(int cents) { return strategy.apply(cents); }
}

TipContext context = new TipContext(TipStrategyFactory.supplierFor(10).get());
System.out.println(context.execute(4200));
```
```python
from abc import ABC, abstractmethod
from typing import Callable

class TipStrategy(ABC):
    @abstractmethod
    def apply(self, cents: int) -> int: ...

class PercentTipStrategy(TipStrategy):
    def __init__(self, percent: int) -> None:
        self._percent = percent

    def apply(self, cents: int) -> int:
        return cents * self._percent // 100

class TipStrategyFactory:
    @staticmethod
    def supplier_for(percent: int) -> Callable[[], TipStrategy]:
        return lambda: PercentTipStrategy(percent)

class TipContext:
    def __init__(self, strategy: TipStrategy) -> None:
        self._strategy = strategy

    def execute(self, cents: int) -> int:
        return self._strategy.apply(cents)

context = TipContext(TipStrategyFactory.supplier_for(10)())
print(context.execute(4200))
```
```text
420
```

It works. Now find the place where the tip is calculated, as a new colleague would have to.

::flow Five stops until you find one multiplication
Where is the tip?:c@0,0 | TipContext:s@1,0 | TipStrategy:s@2,0
TipStrategyFactory:s@2,1 | PercentTipStrategy:s@1,1 | cents × 10 / 100:ok@0,1
Where is the tip? > TipContext: 1
TipContext > TipStrategy: 2
TipStrategy > TipStrategyFactory: 3
TipStrategyFactory > PercentTipStrategy: 4
PercentTipStrategy > cents × 10 / 100: 5
::

The same thing without the show:

```java
class Tip {
    static int of(int cents, int percent) { return cents * percent / 100; }
}

System.out.println(Tip.of(4200, 10));
```
```python
def tip(cents: int, percent: int) -> int:
    return cents * percent // 100

print(tip(4200, 10))
```
```text
420
```

::stack What each version costs
cols: | Four classes | One method
{plain} Lines to read | about 25 | 3
{plain} Names to learn | 4 | 1
{plain} Places for a mistake | many | one
{plain} Can do more today | no | no
{good} If a second kind of tip comes | already there | 10 minutes of work, then
::

The last line is the honest argument for the big version. But you pay for it now, every day, and the second kind may never come. That is the topic of the next lesson, [YAGNI](yagni.html).

## Every layer has a price
::lanes A bug in the tip: where the time goes
x: 0 min, 10 min, 20 min, 30 min, 40 min
lane Simple :: 0-0.6 find:ok; 0.6-1.4 fix, test:ok
lane Four classes :: 0-2.2 find the right class:hot; 2.2-3 fix:warm; 3-4 test:warm
::

(The minutes are only an example, but the order is typical: most time goes into **finding and understanding**, not into typing.)

Classes are not bad, and patterns are not bad. They are answers. They become a problem when nobody asked the question.

## Simple does not mean short
A short line can be very hard to read. What does this do?

```java
int n = 40;
System.out.println((n & (n - 1)) == 0 ? "yes" : "no");
System.out.println((n ^ (n >> 1)) < 32 ? "a" : "b");
```
```python
n = 40
print("yes" if (n & (n - 1)) == 0 else "no")
print("a" if (n ^ (n >> 1)) < 32 else "b")
```
```text
no
b
```

The first line asks if the number is a power of two. If you need that, give it a name, and the trick may stay:

```java
class Numbers {
    /** 1, 2, 4, 8, 16 ... have exactly one bit set. */
    static boolean isPowerOfTwo(int n) { return n > 0 && Integer.bitCount(n) == 1; }
}

System.out.println(Numbers.isPowerOfTwo(40) ? "yes" : "no");
System.out.println(Numbers.isPowerOfTwo(64) ? "yes" : "no");
```
```python
def is_power_of_two(n: int) -> bool:
    """1, 2, 4, 8, 16 ... have exactly one bit set."""
    return n > 0 and n.bit_count() == 1

print("yes" if is_power_of_two(40) else "no")
print("yes" if is_power_of_two(64) else "no")
```
```text
no
yes
```

::stack Three words that people mix up
cols: Word | Means | Goal?
{good} Simple | Few parts, clear names, one way through | Yes
{warm} Short | Few letters | Only if it stays clear
{hot} Clever | You are proud of it. In three months you do not understand it | No
::

## Signs of too much
::steps Five warning signs
An interface with one class behind it, and no second one in sight | Remove the interface | layer
A class whose name ends in Manager, Helper or Processor and says nothing | Ask what it really does | name
A method that only calls one other method | Remove it | pass-through
You need a picture to explain a simple task | Draw the task first, then the code | too big
You use a pattern because you know it | Say the problem first. No problem, no pattern | show
::

## How to be simple on purpose
::activity Do I need this extra class?
s:start@0,0
Is there a requirement for it today?:d@1,0 | Does it make another class clearly smaller?:d@1,1
Write it:ok@2,0 | Leave it out:hl@1,2
s > Is there a requirement for it today?
Is there a requirement for it today? > Write it: yes
Is there a requirement for it today? > Does it make another class clearly smaller?: no
Does it make another class clearly smaller? > Write it: yes
Does it make another class clearly smaller? > Leave it out: no
::

But do not go too far in the other direction. One class with 900 lines is not simple either. It has few parts, but nobody finds anything inside. Simple means: **each part is easy, and the way from one part to the next is clear.**

::plot How hard it is to understand the program
x: number of classes for the same task
y: effort to understand
xt: 0=1, 1=5, 2=10, 3=20, 4=40
yt: 0=low, 5=middle, 10=high
line effort [hot]: 0 9.5, 0.4 6, 1 3, 1.6 2.3, 2 2.6, 3 5, 4 8.5
mark 1.6 2.3 b: the sweet spot
mark 0 9.5 r: one giant class
mark 4 8.5 al: too many small ones
::

> tip: In the interview|Start with the smallest design that covers the requirements. Then say: "If more kinds of tips come, I would put an interface here." You show that you **know** the pattern and that you know when **not** to use it. That is worth more than using it.

## The official words
| They say | It means |
| **Overengineering** | More classes and patterns than the task needs |
| **Indirection** | One more stop between the question and the answer |
| **Readability** | How quickly somebody else understands the code |
| **Accidental complexity** | Difficulty that comes from our code, not from the task |
| **Premature abstraction** | An interface made before there is a second kind |

!! I take the simplest design that meets today's requirements, and I say where it could grow.
!! A pattern is an answer. If I cannot name the problem it solves here, I leave it out.
!! Simple is not short: clear names and small steps win over a clever line.

?? What does KISS ask of you?
Choose the simplest solution that does the job correctly, and let every extra part prove that it is needed.
?? What does an unnecessary layer cost?
Everybody who reads the code must understand it. Finding and testing take longer, and there are more places for mistakes.
?? Is the shortest code always the simplest?
No. A clever line can be very hard to read. Simple means easy to understand.
?? Name two signs of too much design.
For example an interface with a single class behind it, or a method that only passes the call on.
?? How can you show in an interview that you know a pattern without using it?
Build the simple version and say in one sentence where the pattern would go if a certain requirement came.
